package com.pharma.stock.movement;

import com.pharma.stock.approval.ApprovalRequest;
import com.pharma.stock.approval.ApprovalRequestRepository;
import com.pharma.stock.approval.ApprovalRequestType;
import com.pharma.stock.approval.ApprovalStatus;
import com.pharma.stock.auth.CustomUserDetails;
import com.pharma.stock.balance.StockBalance;
import com.pharma.stock.balance.StockBalanceRepository;
import com.pharma.stock.batch.Batch;
import com.pharma.stock.batch.BatchRepository;
import com.pharma.stock.common.ApiException;
import com.pharma.stock.common.ResourceNotFoundException;
import com.pharma.stock.movement.dto.MovementHistoryDto;
import com.pharma.stock.movement.dto.StockEntryItemRequest;
import com.pharma.stock.movement.dto.StockEntryRequest;
import com.pharma.stock.movement.dto.StockEntryResponse;
import com.pharma.stock.movement.dto.StockExitItemRequest;
import com.pharma.stock.movement.dto.StockExitRequest;
import com.pharma.stock.movement.dto.StockExitResponse;
import com.pharma.stock.product.Article;
import com.pharma.stock.product.ArticleRepository;
import com.pharma.stock.supplier.Supplier;
import com.pharma.stock.supplier.SupplierRepository;
import com.pharma.stock.user.Role;
import com.pharma.stock.user.User;
import com.pharma.stock.user.UserRepository;
import com.pharma.stock.warehouse.WarehouseRow;
import com.pharma.stock.warehouse.WarehouseRowRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class StockMovementService {

    private final StockEntryRepository stockEntryRepository;
    private final StockExitRepository stockExitRepository;
    private final ArticleRepository articleRepository;
    private final SupplierRepository supplierRepository;
    private final BatchRepository batchRepository;
    private final WarehouseRowRepository warehouseRowRepository;
    private final StockBalanceRepository stockBalanceRepository;
    private final UserRepository userRepository;
    private final ApprovalRequestRepository approvalRequestRepository;

    private User getCurrentUser() {
        Object principal = SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        if (principal instanceof CustomUserDetails userDetails) {
            return userRepository.findById(userDetails.getId())
                    .orElseThrow(() -> new ApiException("User not found"));
        }
        throw new ApiException("Authentication required");
    }

    private String generateEntryReference() {
        String datePrefix = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        String ref;
        int count = 1;
        do {
            ref = String.format("BL-%s-%04d", datePrefix, count++);
        } while (stockEntryRepository.existsByReference(ref));
        return ref;
    }

    private String generateExitReference() {
        String datePrefix = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        String ref;
        int count = 1;
        do {
            ref = String.format("EXT-%s-%04d", datePrefix, count++);
        } while (stockExitRepository.existsByReference(ref));
        return ref;
    }

    private WarehouseRow resolveWarehouseRow(UUID rowId, String rowName) {
        if (rowId != null) {
            return warehouseRowRepository.findById(rowId)
                    .orElseThrow(() -> new ResourceNotFoundException("Warehouse Row", "id", rowId));
        }
        if (rowName != null && !rowName.trim().isEmpty()) {
            List<WarehouseRow> allRows = warehouseRowRepository.findAll();
            for (WarehouseRow r : allRows) {
                if (r.getRowName().equalsIgnoreCase(rowName.trim()) || r.getRowCode().equalsIgnoreCase(rowName.trim())) {
                    return r;
                }
            }
        }
        // Fallback to first available active row
        List<WarehouseRow> allRows = warehouseRowRepository.findAll();
        if (!allRows.isEmpty()) {
            return allRows.get(0);
        }
        throw new ApiException("No warehouse row found. Please configure warehouse storage rows first.");
    }

    private boolean isExpiredDisposalReason(String reason) {
        if (reason == null) return false;
        String r = reason.trim().toUpperCase();
        return r.equals("EXPIRED_DISPOSAL")
                || r.contains("EXPIRED")
                || r.contains("PERIM")
                || r.contains("REBUT")
                || r.contains("DESTRUCTION");
    }

    private void validateBatchForExit(Batch batch, Article article, String reason) {
        if (!batch.getArticle().getId().equals(article.getId())) {
            throw new ApiException(String.format("Le lot '%s' n'appartient pas à l'article '%s'",
                    batch.getBatchNumber(), article.getName()));
        }

        boolean isDisposal = isExpiredDisposalReason(reason);

        if (batch.isExpired() && !isDisposal) {
            throw new ApiException(String.format(
                    "Le lot '%s' de l'article '%s' est périmé depuis le %s. Sa sortie est interdite pour le motif '%s' (autorisée uniquement pour 'Destruction / Rebut de produits périmés').",
                    batch.getBatchNumber(), article.getName(), batch.getExpiryDate(), reason));
        }

        if (!batch.isExpired() && isDisposal) {
            throw new ApiException(String.format(
                    "Le lot '%s' de l'article '%s' n'est pas périmé (date de péremption : %s). Le motif 'Destruction / Rebut de produits périmés' ne s'applique qu'aux lots déjà périmés.",
                    batch.getBatchNumber(), article.getName(), batch.getExpiryDate()));
        }
    }

    /**
     * Determine effective picking strategy for an article withdrawal.
     */
    private PickingStrategy resolvePickingStrategy(StockExitItemRequest itemReq, Article article) {
        if (itemReq.getPickingStrategy() != null) {
            return itemReq.getPickingStrategy();
        }
        if (!article.isPerishable()) {
            return PickingStrategy.FIFO;
        }
        if (article.getDefaultPickingStrategy() != null) {
            return article.getDefaultPickingStrategy();
        }
        return PickingStrategy.FEFO;
    }

    /**
     * Resolve candidate balances according to the chosen strategy:
     * - FEFO: Earliest expiry date first.
     * - FIFO: Earliest reception / arrival date first (stock_entries.entry_date).
     * - SINGLE_BATCH: Full quantity from 1 single lot (anti-fragmentation).
     * - CLEAN_SWEEP: Clear out remnants when expiry dates are similar (within 60 days).
     */
    private List<StockBalance> resolveCandidateBalances(Article article, BigDecimal requestedQty, PickingStrategy strategy, boolean isDisposal) {
        if (isDisposal) {
            List<StockBalance> expired = stockBalanceRepository.findExpiredBalancesByArticleFEFO(article.getId());
            if (expired.isEmpty()) {
                throw new ApiException(String.format(
                        "Aucun lot périmé disponible en stock pour l'article '%s' (%s).",
                        article.getName(), article.getArticleCode()));
            }
            return expired;
        }

        switch (strategy) {
            case FIFO:
                return stockBalanceRepository.findActiveBalancesByArticleFIFO(article.getId());

            case SINGLE_BATCH:
                return resolveSingleBatchBalances(article, requestedQty);

            case CLEAN_SWEEP:
                return resolveCleanSweepBalances(article, requestedQty);

            case FEFO:
            default:
                return stockBalanceRepository.findActiveBalancesByArticleFEFO(article.getId());
        }
    }

    /**
     * SINGLE_BATCH (Mono-Lot / Anti-Fragmentation):
     * Guarantees that the entire requested quantity comes from a single lot.
     */
    private List<StockBalance> resolveSingleBatchBalances(Article article, BigDecimal requestedQty) {
        List<StockBalance> allBalances = article.isPerishable()
                ? stockBalanceRepository.findActiveBalancesByArticleFEFO(article.getId())
                : stockBalanceRepository.findActiveBalancesByArticleFIFO(article.getId());

        if (allBalances.isEmpty()) {
            return allBalances;
        }

        Map<UUID, List<StockBalance>> byBatch = allBalances.stream()
                .collect(Collectors.groupingBy(sb -> sb.getBatch().getId(), LinkedHashMap::new, Collectors.toList()));

        List<Map.Entry<UUID, List<StockBalance>>> qualifying = byBatch.entrySet().stream()
                .filter(entry -> {
                    BigDecimal totalBatch = entry.getValue().stream()
                            .map(StockBalance::getQuantity)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
                    return totalBatch.compareTo(requestedQty) >= 0;
                })
                .collect(Collectors.toList());

        if (qualifying.isEmpty()) {
            BigDecimal maxAvailableInSingleBatch = byBatch.values().stream()
                    .map(list -> list.stream().map(StockBalance::getQuantity).reduce(BigDecimal.ZERO, BigDecimal::add))
                    .max(BigDecimal::compareTo)
                    .orElse(BigDecimal.ZERO);

            throw new ApiException(String.format(
                    "Règle Mono-Lot non satisfaite pour l'article '%s' : aucun lot unique ne dispose de la quantité requise (%s). Le lot le plus pourvu dispose de %s unité(s). Veuillez ajuster la quantité ou désactiver le mode Mono-Lot.",
                    article.getName(), requestedQty, maxAvailableInSingleBatch));
        }

        qualifying.sort((e1, e2) -> {
            Batch b1 = e1.getValue().get(0).getBatch();
            Batch b2 = e2.getValue().get(0).getBatch();

            if (article.isPerishable() && b1.getExpiryDate() != null && b2.getExpiryDate() != null) {
                int cmp = b1.getExpiryDate().compareTo(b2.getExpiryDate());
                if (cmp != 0) return cmp;
            }

            BigDecimal total1 = e1.getValue().stream().map(StockBalance::getQuantity).reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal total2 = e2.getValue().stream().map(StockBalance::getQuantity).reduce(BigDecimal.ZERO, BigDecimal::add);
            return total1.compareTo(total2);
        });

        return qualifying.get(0).getValue();
    }

    /**
     * CLEAN_SWEEP (Vidange d'Entames / Batch Exhaustion):
     * If multiple lots have similar expiry dates (within 60 days of the earliest expiry),
     * prioritize exact matches or smallest quantities to clear out shelf remnants.
     */
    private List<StockBalance> resolveCleanSweepBalances(Article article, BigDecimal requestedQty) {
        List<StockBalance> fefoBalances = stockBalanceRepository.findActiveBalancesByArticleFEFO(article.getId());
        if (fefoBalances.size() <= 1) {
            return fefoBalances;
        }

        LocalDate minExpiry = fefoBalances.stream()
                .map(sb -> sb.getBatch().getExpiryDate())
                .filter(Objects::nonNull)
                .min(LocalDate::compareTo)
                .orElse(null);

        if (minExpiry == null) {
            List<StockBalance> sorted = new ArrayList<>(fefoBalances);
            sorted.sort(Comparator.comparing(StockBalance::getQuantity));
            return sorted;
        }

        LocalDate similarityThreshold = minExpiry.plusDays(60);

        List<StockBalance> nearTermCandidates = new ArrayList<>();
        List<StockBalance> laterCandidates = new ArrayList<>();

        for (StockBalance sb : fefoBalances) {
            LocalDate exp = sb.getBatch().getExpiryDate();
            if (exp == null || !exp.isAfter(similarityThreshold)) {
                nearTermCandidates.add(sb);
            } else {
                laterCandidates.add(sb);
            }
        }

        nearTermCandidates.sort((b1, b2) -> {
            boolean b1Exact = b1.getQuantity().compareTo(requestedQty) == 0;
            boolean b2Exact = b2.getQuantity().compareTo(requestedQty) == 0;
            if (b1Exact && !b2Exact) return -1;
            if (!b1Exact && b2Exact) return 1;

            int qtyCmp = b1.getQuantity().compareTo(b2.getQuantity());
            if (qtyCmp != 0) return qtyCmp;

            if (b1.getBatch().getExpiryDate() != null && b2.getBatch().getExpiryDate() != null) {
                return b1.getBatch().getExpiryDate().compareTo(b2.getBatch().getExpiryDate());
            }
            return 0;
        });

        List<StockBalance> result = new ArrayList<>(nearTermCandidates);
        result.addAll(laterCandidates);
        return result;
    }

    @Transactional
    public StockEntryResponse recordStockEntry(StockEntryRequest request) {
        Supplier supplier = supplierRepository.findById(request.getSupplierId())
                .orElseThrow(() -> new ResourceNotFoundException("Supplier", "id", request.getSupplierId()));

        User currentUser = getCurrentUser();

        String deliveryNote = request.resolveDeliveryNoteNumber();
        if (deliveryNote == null || deliveryNote.isBlank()) {
            deliveryNote = generateEntryReference();
        }

        String reference = request.getReference() != null && !request.getReference().isBlank()
                ? request.getReference().trim().toUpperCase()
                : deliveryNote;

        boolean isAdjoint = currentUser.getRole() == Role.ROLE_ADJOINT || currentUser.getRole() == Role.ROLE_EMPLOYEE;
        LocalDateTime expiresAt = isAdjoint ? LocalDateTime.now().plusHours(24) : null;
        ApprovalStatus initialStatus = isAdjoint ? ApprovalStatus.PENDING : ApprovalStatus.APPROVED;

        StockEntry entry = StockEntry.builder()
                .deliveryNoteNumber(deliveryNote)
                .reference(reference)
                .supplier(supplier)
                .supplierName(supplier.getName())
                .supplierCode(supplier.getCode())
                .entryDate(request.getEntryDate() != null ? request.getEntryDate() : LocalDateTime.now())
                .status(initialStatus)
                .isTemporary(isAdjoint)
                .expiresAt(expiresAt)
                .createdBy(currentUser)
                .recordedBy(currentUser)
                .notes(request.getNotes())
                .items(new ArrayList<>())
                .build();

        for (StockEntryItemRequest itemReq : request.getItems()) {
            UUID articleId = itemReq.resolveArticleId();
            if (articleId == null) {
                throw new ApiException("Article ID is required for each reception item");
            }
            Article article = articleRepository.findById(articleId)
                    .orElseThrow(() -> new ResourceNotFoundException("Article", "id", articleId));

            WarehouseRow warehouseRow = resolveWarehouseRow(itemReq.getWarehouseRowId(), itemReq.getRowLocation());

            // 1. Find or create Batch
            String cleanBatchNumber = itemReq.getBatchNumber().trim().toUpperCase();
            Batch batch = batchRepository.findByArticleIdAndBatchNumber(article.getId(), cleanBatchNumber)
                    .orElse(null);

            if (batch == null) {
                int initQty = itemReq.getQuantity() != null ? itemReq.getQuantity().intValue() : 0;
                batch = Batch.builder()
                        .article(article)
                        .batchNumber(cleanBatchNumber)
                        .manufacturingDate(itemReq.getManufacturingDate())
                        .expiryDate(itemReq.getExpiryDate())
                        .qualityStatus(itemReq.getQualityStatus() != null ? itemReq.getQualityStatus() : "CONFORME")
                        .initialQuantity(initQty)
                        .currentQuantity(initQty)
                        .status("ACTIVE")
                        .active(true)
                        .build();
                batch = batchRepository.save(batch);
            } else {
                if (batch.getCurrentQuantity() != null && itemReq.getQuantity() != null) {
                    batch.setCurrentQuantity(batch.getCurrentQuantity() + itemReq.getQuantity().intValue());
                    batchRepository.save(batch);
                }
            }

            // 2. Update or create StockBalance for (batch, warehouseRow)
            StockBalance balance = stockBalanceRepository
                    .findByBatchIdAndWarehouseRowId(batch.getId(), warehouseRow.getId())
                    .orElse(null);

            if (balance == null) {
                balance = StockBalance.builder()
                        .batch(batch)
                        .warehouseRow(warehouseRow)
                        .quantity(itemReq.getQuantity())
                        .updatedAt(LocalDateTime.now())
                        .build();
            } else {
                balance.setQuantity(balance.getQuantity().add(itemReq.getQuantity()));
                balance.setUpdatedAt(LocalDateTime.now());
            }
            stockBalanceRepository.save(balance);

            // 3. Create Entry Item
            BigDecimal unitPrice = itemReq.getUnitPrice() != null ? itemReq.getUnitPrice() : article.getUnitPrice();
            StockEntryItem item = StockEntryItem.builder()
                    .stockEntry(entry)
                    .batch(batch)
                    .warehouseRow(warehouseRow)
                    .quantity(itemReq.getQuantity())
                    .unitPrice(unitPrice)
                    .batchNumber(batch.getBatchNumber())
                    .manufacturingDate(batch.getManufacturingDate())
                    .expiryDate(batch.getExpiryDate())
                    .build();

            entry.getItems().add(item);
        }

        StockEntry savedEntry = stockEntryRepository.save(entry);

        if (isAdjoint) {
            ApprovalRequest approvalReq = ApprovalRequest.builder()
                    .requestType(ApprovalRequestType.STOCK_ENTRY)
                    .title("Réception de stock temporaire (BL) #" + savedEntry.getDeliveryNoteNumber())
                    .description(String.format("Réception de %d article(s) - BL: %s - Fournisseur: %s (Adjoint: %s)",
                            savedEntry.getItems().size(), savedEntry.getDeliveryNoteNumber(), supplier.getName(), currentUser.getFullName()))
                    .entityType("StockEntry")
                    .entityId(savedEntry.getId())
                    .status(ApprovalStatus.PENDING)
                    .requestedBy(currentUser)
                    .requestedAt(LocalDateTime.now())
                    .expiresAt(savedEntry.getExpiresAt())
                    .build();
            approvalRequestRepository.save(approvalReq);
        }

        return mapToEntryResponse(savedEntry);
    }

    @Transactional
    public StockExitResponse recordStockExit(StockExitRequest request) {
        User currentUser = getCurrentUser();
        User responsible = currentUser;
        if (request.getResponsibleEmployeeId() != null) {
            responsible = userRepository.findById(request.getResponsibleEmployeeId())
                    .orElse(currentUser);
        }

        String reference = (request.getReference() != null && !request.getReference().isBlank())
                ? request.getReference().trim().toUpperCase()
                : generateExitReference();

        boolean isAdjoint = currentUser.getRole() == Role.ROLE_ADJOINT || currentUser.getRole() == Role.ROLE_EMPLOYEE;
        LocalDateTime expiresAt = isAdjoint ? LocalDateTime.now().plusHours(24) : null;
        ApprovalStatus initialStatus = isAdjoint ? ApprovalStatus.PENDING : ApprovalStatus.APPROVED;

        StockExit exit = StockExit.builder()
                .reference(reference)
                .exitDate(LocalDateTime.now())
                .reason(request.getReason())
                .createdBy(responsible)
                .recordedBy(currentUser)
                .responsibleEmployee(responsible)
                .notes(request.getNotes())
                .status(initialStatus)
                .isTemporary(isAdjoint)
                .expiresAt(expiresAt)
                .items(new ArrayList<>())
                .build();

        for (StockExitItemRequest itemReq : request.getItems()) {
            UUID articleId = itemReq.resolveArticleId();
            if (articleId == null) {
                throw new ApiException("Article ID is required for each withdrawal item");
            }
            Article article = articleRepository.findById(articleId)
                    .orElseThrow(() -> new ResourceNotFoundException("Article", "id", articleId));

            BigDecimal requestedQty = itemReq.getQuantity();

            if (itemReq.getBatchId() != null && itemReq.getWarehouseRowId() != null) {
                // Specific batch and row requested
                StockBalance balance = stockBalanceRepository
                        .findByBatchIdAndWarehouseRowId(itemReq.getBatchId(), itemReq.getWarehouseRowId())
                        .orElseThrow(() -> new ApiException("No stock found for batch in specified row"));

                validateBatchForExit(balance.getBatch(), article, request.getReason());

                if (balance.getQuantity().compareTo(requestedQty) < 0) {
                    throw new ApiException(String.format(
                            "Insufficient stock in row '%s' for batch %s of article '%s'. Requested: %s, Available: %s",
                            balance.getWarehouseRow().getRowName(), balance.getBatch().getBatchNumber(),
                            article.getName(), requestedQty, balance.getQuantity()));
                }

                balance.setQuantity(balance.getQuantity().subtract(requestedQty));
                balance.setUpdatedAt(LocalDateTime.now());
                stockBalanceRepository.save(balance);

                StockExitItem exitItem = StockExitItem.builder()
                        .stockExit(exit)
                        .batch(balance.getBatch())
                        .warehouseRow(balance.getWarehouseRow())
                        .quantity(requestedQty)
                        .pickingStrategy(PickingStrategy.FEFO)
                        .build();
                exit.getItems().add(exitItem);

            } else if (itemReq.getBatchId() != null) {
                // Specific batch requested, allocate across rows where batch is present
                Batch batch = batchRepository.findById(itemReq.getBatchId())
                        .orElseThrow(() -> new ResourceNotFoundException("Batch", "id", itemReq.getBatchId()));
                validateBatchForExit(batch, article, request.getReason());

                List<StockBalance> balances = stockBalanceRepository.findByBatchId(itemReq.getBatchId()).stream()
                        .filter(sb -> sb.getQuantity().compareTo(BigDecimal.ZERO) > 0)
                        .collect(Collectors.toList());

                BigDecimal totalBatchStock = balances.stream()
                        .map(StockBalance::getQuantity)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);

                if (totalBatchStock.compareTo(requestedQty) < 0) {
                    throw new ApiException(String.format(
                            "Insufficient stock for batch of article '%s'. Requested: %s, Available: %s",
                            article.getName(), requestedQty, totalBatchStock));
                }

                BigDecimal remainingToDeduct = requestedQty;
                for (StockBalance b : balances) {
                    if (remainingToDeduct.compareTo(BigDecimal.ZERO) <= 0) break;

                    BigDecimal toDeduct = b.getQuantity().min(remainingToDeduct);
                    b.setQuantity(b.getQuantity().subtract(toDeduct));
                    b.setUpdatedAt(LocalDateTime.now());
                    stockBalanceRepository.save(b);

                    StockExitItem exitItem = StockExitItem.builder()
                            .stockExit(exit)
                            .batch(b.getBatch())
                            .warehouseRow(b.getWarehouseRow())
                            .quantity(toDeduct)
                            .pickingStrategy(PickingStrategy.FEFO)
                            .build();
                    exit.getItems().add(exitItem);

                    remainingToDeduct = remainingToDeduct.subtract(toDeduct);
                }

            } else {
                // Automatic Allocation using the resolved picking strategy:
                // FEFO, FIFO, SINGLE_BATCH, or CLEAN_SWEEP
                boolean isDisposal = isExpiredDisposalReason(request.getReason());
                PickingStrategy effectiveStrategy = isDisposal ? PickingStrategy.FEFO : resolvePickingStrategy(itemReq, article);

                List<StockBalance> candidateBalances = resolveCandidateBalances(article, requestedQty, effectiveStrategy, isDisposal);

                BigDecimal totalArticleStock = candidateBalances.stream()
                        .map(StockBalance::getQuantity)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);

                if (totalArticleStock.compareTo(requestedQty) < 0) {
                    if (!isDisposal && article.isPerishable()) {
                        BigDecimal expiredStock = stockBalanceRepository.getExpiredQuantityByArticleId(article.getId());
                        if (expiredStock != null && expiredStock.compareTo(BigDecimal.ZERO) > 0) {
                            throw new ApiException(String.format(
                                    "Stock conforme et non périmé insuffisant pour l'article '%s' (%s). Demandé: %s, Disponible non périmé: %s. (Note: %s unité(s) en stock sont bloquées car périmées).",
                                    article.getName(), article.getArticleCode(), requestedQty, totalArticleStock, expiredStock));
                        }
                    }
                    throw new ApiException(String.format(
                            "Stock insuffisant pour l'article '%s' (%s). Demandé: %s, Disponible: %s (Stratégie: %s)",
                            article.getName(), article.getArticleCode(), requestedQty, totalArticleStock, effectiveStrategy));
                }

                BigDecimal remainingToDeduct = requestedQty;
                for (StockBalance b : candidateBalances) {
                    if (remainingToDeduct.compareTo(BigDecimal.ZERO) <= 0) break;

                    BigDecimal toDeduct = b.getQuantity().min(remainingToDeduct);
                    b.setQuantity(b.getQuantity().subtract(toDeduct));
                    b.setUpdatedAt(LocalDateTime.now());
                    stockBalanceRepository.save(b);

                    StockExitItem exitItem = StockExitItem.builder()
                            .stockExit(exit)
                            .batch(b.getBatch())
                            .warehouseRow(b.getWarehouseRow())
                            .quantity(toDeduct)
                            .pickingStrategy(effectiveStrategy)
                            .build();
                    exit.getItems().add(exitItem);

                    remainingToDeduct = remainingToDeduct.subtract(toDeduct);
                }
            }
        }

        StockExit savedExit = stockExitRepository.save(exit);

        if (isAdjoint) {
            ApprovalRequest approvalReq = ApprovalRequest.builder()
                    .requestType(ApprovalRequestType.STOCK_EXIT)
                    .title("Sortie de stock temporaire #" + savedExit.getReference())
                    .description(String.format("Sortie de %d article(s) - Motif: %s (Adjoint: %s)",
                            savedExit.getItems().size(), savedExit.getReason(), currentUser.getFullName()))
                    .entityType("StockExit")
                    .entityId(savedExit.getId())
                    .status(ApprovalStatus.PENDING)
                    .requestedBy(currentUser)
                    .requestedAt(LocalDateTime.now())
                    .expiresAt(savedExit.getExpiresAt())
                    .build();
            approvalRequestRepository.save(approvalReq);
        }

        return mapToExitResponse(savedExit);
    }

    @Transactional
    public void confirmTemporaryExit(UUID exitId, User adminUser, String notes) {
        StockExit exit = stockExitRepository.findById(exitId)
                .orElseThrow(() -> new ResourceNotFoundException("StockExit", "id", exitId));

        if (exit.getStatus() != ApprovalStatus.PENDING) {
            return;
        }

        exit.setStatus(ApprovalStatus.APPROVED);
        exit.setTemporary(false);
        exit.setReviewedBy(adminUser);
        exit.setReviewedAt(LocalDateTime.now());
        if (notes != null && !notes.isBlank()) {
            exit.setNotes((exit.getNotes() != null ? exit.getNotes() + " | " : "") + "[Validé par " + adminUser.getFullName() + ": " + notes + "]");
        }
        stockExitRepository.save(exit);
    }

    @Transactional
    public void voidTemporaryExit(UUID exitId, User reviewer, String reason) {
        StockExit exit = stockExitRepository.findById(exitId)
                .orElseThrow(() -> new ResourceNotFoundException("StockExit", "id", exitId));

        if (exit.getStatus() != ApprovalStatus.PENDING) {
            return;
        }

        // Return provisionally deducted quantities back to StockBalance
        for (StockExitItem item : exit.getItems()) {
            if (item.getBatch() != null && item.getWarehouseRow() != null) {
                StockBalance balance = stockBalanceRepository
                        .findByBatchIdAndWarehouseRowId(item.getBatch().getId(), item.getWarehouseRow().getId())
                        .orElse(null);

                if (balance != null) {
                    balance.setQuantity(balance.getQuantity().add(item.getQuantity()));
                    balance.setUpdatedAt(LocalDateTime.now());
                    stockBalanceRepository.save(balance);
                } else {
                    StockBalance restored = StockBalance.builder()
                            .batch(item.getBatch())
                            .warehouseRow(item.getWarehouseRow())
                            .quantity(item.getQuantity())
                            .updatedAt(LocalDateTime.now())
                            .build();
                    stockBalanceRepository.save(restored);
                }
            }
        }

        exit.setStatus(ApprovalStatus.VOID);
        exit.setTemporary(false);
        exit.setReviewedBy(reviewer);
        exit.setReviewedAt(LocalDateTime.now());
        exit.setNotes((exit.getNotes() != null ? exit.getNotes() + " | " : "") + "[ANNULÉ / VOID: " + reason + "]");
        stockExitRepository.save(exit);
    }

    @Transactional
    public void reExecuteVoidedExit(UUID exitId, User superAdmin, String notes) {
        StockExit exit = stockExitRepository.findById(exitId)
                .orElseThrow(() -> new ResourceNotFoundException("StockExit", "id", exitId));

        // Re-deduct quantities from StockBalance for all items
        for (StockExitItem item : exit.getItems()) {
            if (item.getBatch() != null && item.getWarehouseRow() != null) {
                StockBalance balance = stockBalanceRepository
                        .findByBatchIdAndWarehouseRowId(item.getBatch().getId(), item.getWarehouseRow().getId())
                        .orElse(null);

                if (balance == null || balance.getQuantity().compareTo(item.getQuantity()) < 0) {
                    BigDecimal available = balance != null ? balance.getQuantity() : BigDecimal.ZERO;
                    throw new ApiException(String.format(
                            "Impossible de ré-accepter la sortie : stock disponible insuffisant pour le lot '%s' dans la rangée '%s'. Requis: %s, Disponible: %s",
                            item.getBatch().getBatchNumber(),
                            item.getWarehouseRow().getRowName(),
                            item.getQuantity(),
                            available
                    ));
                }

                balance.setQuantity(balance.getQuantity().subtract(item.getQuantity()));
                balance.setUpdatedAt(LocalDateTime.now());
                stockBalanceRepository.save(balance);
            }
        }

        exit.setStatus(ApprovalStatus.APPROVED);
        exit.setTemporary(false);
        exit.setReviewedBy(superAdmin);
        exit.setReviewedAt(LocalDateTime.now());
        exit.setNotes((exit.getNotes() != null ? exit.getNotes() + " | " : "") + "[RÉ-ACCEPTÉ APRÈS EXPIRATION par Super Admin (" + superAdmin.getFullName() + "): " + notes + "]");
        stockExitRepository.save(exit);
    }

    @Transactional
    public void confirmTemporaryEntry(UUID entryId, User adminUser, String notes) {
        StockEntry entry = stockEntryRepository.findById(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("StockEntry", "id", entryId));

        if (entry.getStatus() != ApprovalStatus.PENDING) {
            return;
        }

        entry.setStatus(ApprovalStatus.APPROVED);
        entry.setTemporary(false);
        entry.setReviewedBy(adminUser);
        entry.setReviewedAt(LocalDateTime.now());
        if (notes != null && !notes.isBlank()) {
            entry.setNotes((entry.getNotes() != null ? entry.getNotes() + " | " : "") + "[Validé par " + adminUser.getFullName() + ": " + notes + "]");
        }
        stockEntryRepository.save(entry);
    }

    @Transactional
    public void voidTemporaryEntry(UUID entryId, User reviewer, String reason) {
        StockEntry entry = stockEntryRepository.findById(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("StockEntry", "id", entryId));

        if (entry.getStatus() != ApprovalStatus.PENDING) {
            return;
        }

        // Deduct provisionally added stock from StockBalance
        for (StockEntryItem item : entry.getItems()) {
            if (item.getBatch() != null && item.getWarehouseRow() != null) {
                StockBalance balance = stockBalanceRepository
                        .findByBatchIdAndWarehouseRowId(item.getBatch().getId(), item.getWarehouseRow().getId())
                        .orElse(null);

                if (balance != null) {
                    BigDecimal newQty = balance.getQuantity().subtract(item.getQuantity());
                    balance.setQuantity(newQty.compareTo(BigDecimal.ZERO) < 0 ? BigDecimal.ZERO : newQty);
                    balance.setUpdatedAt(LocalDateTime.now());
                    stockBalanceRepository.save(balance);
                }

                Batch batch = item.getBatch();
                if (batch != null && batch.getCurrentQuantity() != null) {
                    int newCurrent = Math.max(0, batch.getCurrentQuantity() - item.getQuantity().intValue());
                    batch.setCurrentQuantity(newCurrent);
                    batchRepository.save(batch);
                }
            }
        }

        entry.setStatus(ApprovalStatus.VOID);
        entry.setTemporary(false);
        entry.setReviewedBy(reviewer);
        entry.setReviewedAt(LocalDateTime.now());
        entry.setNotes((entry.getNotes() != null ? entry.getNotes() + " | " : "") + "[ANNULÉ / VOID: " + reason + "]");
        stockEntryRepository.save(entry);
    }

    @Transactional
    public void reExecuteVoidedEntry(UUID entryId, User superAdmin, String notes) {
        StockEntry entry = stockEntryRepository.findById(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("StockEntry", "id", entryId));

        // Re-add quantities to StockBalance
        for (StockEntryItem item : entry.getItems()) {
            if (item.getBatch() != null && item.getWarehouseRow() != null) {
                StockBalance balance = stockBalanceRepository
                        .findByBatchIdAndWarehouseRowId(item.getBatch().getId(), item.getWarehouseRow().getId())
                        .orElse(null);

                if (balance != null) {
                    balance.setQuantity(balance.getQuantity().add(item.getQuantity()));
                    balance.setUpdatedAt(LocalDateTime.now());
                    stockBalanceRepository.save(balance);
                } else {
                    StockBalance newBalance = StockBalance.builder()
                            .batch(item.getBatch())
                            .warehouseRow(item.getWarehouseRow())
                            .quantity(item.getQuantity())
                            .updatedAt(LocalDateTime.now())
                            .build();
                    stockBalanceRepository.save(newBalance);
                }

                Batch batch = item.getBatch();
                if (batch != null && batch.getCurrentQuantity() != null) {
                    batch.setCurrentQuantity(batch.getCurrentQuantity() + item.getQuantity().intValue());
                    batchRepository.save(batch);
                }
            }
        }

        entry.setStatus(ApprovalStatus.APPROVED);
        entry.setTemporary(false);
        entry.setReviewedBy(superAdmin);
        entry.setReviewedAt(LocalDateTime.now());
        entry.setNotes((entry.getNotes() != null ? entry.getNotes() + " | " : "") + "[RÉ-ACCEPTÉ APRÈS EXPIRATION par Super Admin (" + superAdmin.getFullName() + "): " + notes + "]");
        stockEntryRepository.save(entry);
    }

    private boolean isAdjointUser(User user) {
        return user != null && (user.getRole() == Role.ROLE_ADJOINT || user.getRole() == Role.ROLE_EMPLOYEE);
    }

    @Transactional(readOnly = true)
    public List<StockEntryResponse> getAllEntries() {
        User currentUser = getCurrentUser();
        boolean restrictToOwn = isAdjointUser(currentUser);
        return stockEntryRepository.findAll().stream()
                .filter(e -> !restrictToOwn || (e.getCreatedBy() != null && e.getCreatedBy().getId().equals(currentUser.getId())))
                .sorted(Comparator.comparing(StockEntry::getEntryDate).reversed())
                .map(this::mapToEntryResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<StockEntryResponse> getAllStockEntries() {
        return getAllEntries();
    }

    @Transactional(readOnly = true)
    public List<StockEntryResponse> getStockEntriesBySupplier(UUID supplierId) {
        return stockEntryRepository.findBySupplierIdOrderByEntryDateDesc(supplierId).stream()
                .map(this::mapToEntryResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<StockExitResponse> getAllExits() {
        User currentUser = getCurrentUser();
        boolean restrictToOwn = isAdjointUser(currentUser);
        return stockExitRepository.findAll().stream()
                .filter(e -> !restrictToOwn || (e.getCreatedBy() != null && e.getCreatedBy().getId().equals(currentUser.getId())))
                .sorted(Comparator.comparing(StockExit::getExitDate).reversed())
                .map(this::mapToExitResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<StockExitResponse> getAllStockExits() {
        return getAllExits();
    }

    @Transactional(readOnly = true)
    public List<MovementHistoryDto> getMovementHistory() {
        return getUnifiedMovementHistory(100);
    }

    @Transactional(readOnly = true)
    public List<MovementHistoryDto> getUnifiedMovementHistory(int limit) {
        User currentUser = getCurrentUser();
        boolean restrictToOwn = isAdjointUser(currentUser);
        List<MovementHistoryDto> history = new ArrayList<>();

        for (StockEntry entry : stockEntryRepository.findAll()) {
            if (restrictToOwn && (entry.getCreatedBy() == null || !entry.getCreatedBy().getId().equals(currentUser.getId()))) {
                continue;
            }
            for (StockEntryItem item : entry.getItems()) {
                Article article = item.getBatch().getArticle();
                String rowDesc = item.getWarehouseRow() != null ? item.getWarehouseRow().getRowName() : "—";
                history.add(MovementHistoryDto.builder()
                        .id(item.getId())
                        .type(MovementType.ENTRY)
                        .reference(entry.getReference())
                        .deliveryNoteNumber(entry.getDeliveryNoteNumber())
                        .timestamp(entry.getEntryDate())
                        .articleCode(article.getArticleCode())
                        .articleName(article.getName())
                        .productCode(article.getArticleCode())
                        .productName(article.getName())
                        .batchNumber(item.getBatch().getBatchNumber())
                        .warehouseRow(rowDesc)
                        .quantity(item.getQuantity())
                        .partyOrReason(entry.getSupplier() != null ? entry.getSupplier().getName() : (entry.getSupplierName() != null ? entry.getSupplierName() : "Fournisseur"))
                        .userFullName(entry.getCreatedBy() != null ? entry.getCreatedBy().getFullName() : "—")
                        .build());
            }
        }

        for (StockExit exit : stockExitRepository.findAll()) {
            if (restrictToOwn && (exit.getCreatedBy() == null || !exit.getCreatedBy().getId().equals(currentUser.getId()))) {
                continue;
            }
            for (StockExitItem item : exit.getItems()) {
                Article article = item.getBatch().getArticle();
                String rowDesc = item.getWarehouseRow() != null ? item.getWarehouseRow().getRowName() : "—";
                history.add(MovementHistoryDto.builder()
                        .id(item.getId())
                        .type(MovementType.EXIT)
                        .reference(exit.getReference())
                        .timestamp(exit.getExitDate())
                        .articleCode(article.getArticleCode())
                        .articleName(article.getName())
                        .productCode(article.getArticleCode())
                        .productName(article.getName())
                        .batchNumber(item.getBatch().getBatchNumber())
                        .warehouseRow(rowDesc)
                        .quantity(item.getQuantity())
                        .partyOrReason(exit.getReason())
                        .userFullName(exit.getCreatedBy() != null ? exit.getCreatedBy().getFullName() : "—")
                        .build());
            }
        }

        var stream = history.stream()
                .sorted(Comparator.comparing(MovementHistoryDto::getTimestamp).reversed());
        if (limit > 0) {
            stream = stream.limit(limit);
        }
        return stream.collect(Collectors.toList());
    }

    private StockEntryResponse mapToEntryResponse(StockEntry entry) {
        List<StockEntryResponse.ItemDto> items = entry.getItems().stream()
                .map(item -> StockEntryResponse.ItemDto.builder()
                        .id(item.getId())
                        .articleId(item.getBatch().getArticle().getId())
                        .articleCode(item.getBatch().getArticle().getArticleCode())
                        .articleName(item.getBatch().getArticle().getName())
                        .productId(item.getBatch().getArticle().getId())
                        .productCode(item.getBatch().getArticle().getArticleCode())
                        .productName(item.getBatch().getArticle().getName())
                        .batchId(item.getBatch().getId())
                        .batchNumber(item.getBatch().getBatchNumber())
                        .manufacturingDate(item.getBatch().getManufacturingDate())
                        .expiryDate(item.getBatch().getExpiryDate())
                        .warehouseRowId(item.getWarehouseRow().getId())
                        .rowName(item.getWarehouseRow().getRowName())
                        .warehouseName(item.getWarehouseRow().getWarehouse() != null ? item.getWarehouseRow().getWarehouse().getName() : "")
                        .quantity(item.getQuantity())
                        .unitPrice(item.getUnitPrice())
                        .build())
                .collect(Collectors.toList());

        UUID suppId = entry.getSupplier() != null ? entry.getSupplier().getId() : null;
        String suppCode = entry.getSupplier() != null ? entry.getSupplier().getCode() : (entry.getSupplierCode() != null ? entry.getSupplierCode() : "FOURN-ARCHIVÉ");
        String suppName = entry.getSupplier() != null ? entry.getSupplier().getName() : (entry.getSupplierName() != null ? entry.getSupplierName() : "Fournisseur Supprimé");

        return StockEntryResponse.builder()
                .id(entry.getId())
                .deliveryNoteNumber(entry.getDeliveryNoteNumber())
                .reference(entry.getReference())
                .supplierId(suppId)
                .supplierCode(suppCode)
                .supplierName(suppName)
                .entryDate(entry.getEntryDate())
                .status(entry.getStatus())
                .isTemporary(entry.isTemporary())
                .expiresAt(entry.getExpiresAt())
                .reviewedByName(entry.getReviewedBy() != null ? entry.getReviewedBy().getFullName() : null)
                .reviewedAt(entry.getReviewedAt())
                .recordedByUsername(entry.getCreatedBy() != null ? entry.getCreatedBy().getUsername() : (entry.getRecordedBy() != null ? entry.getRecordedBy().getUsername() : "—"))
                .recordedByName(entry.getCreatedBy() != null ? entry.getCreatedBy().getFullName() : (entry.getRecordedBy() != null ? entry.getRecordedBy().getFullName() : "—"))
                .notes(entry.getNotes())
                .items(items)
                .build();
    }

    private StockExitResponse mapToExitResponse(StockExit exit) {
        List<StockExitResponse.ItemDto> items = exit.getItems().stream()
                .map(item -> StockExitResponse.ItemDto.builder()
                        .id(item.getId())
                        .articleId(item.getBatch().getArticle().getId())
                        .articleCode(item.getBatch().getArticle().getArticleCode())
                        .articleName(item.getBatch().getArticle().getName())
                        .productId(item.getBatch().getArticle().getId())
                        .productCode(item.getBatch().getArticle().getArticleCode())
                        .productName(item.getBatch().getArticle().getName())
                        .batchId(item.getBatch().getId())
                        .batchNumber(item.getBatch().getBatchNumber())
                        .expiryDate(item.getBatch().getExpiryDate())
                        .warehouseRowId(item.getWarehouseRow().getId())
                        .rowName(item.getWarehouseRow().getRowName())
                        .warehouseName(item.getWarehouseRow().getWarehouse() != null ? item.getWarehouseRow().getWarehouse().getName() : "")
                        .quantity(item.getQuantity())
                        .pickingStrategy(item.getPickingStrategy() != null ? item.getPickingStrategy().name() : null)
                        .build())
                .collect(Collectors.toList());

        return StockExitResponse.builder()
                .id(exit.getId())
                .reference(exit.getReference())
                .exitDate(exit.getExitDate())
                .reason(exit.getReason())
                .status(exit.getStatus() != null ? exit.getStatus().name() : ApprovalStatus.APPROVED.name())
                .isTemporary(exit.isTemporary())
                .expiresAt(exit.getExpiresAt())
                .reviewedByName(exit.getReviewedBy() != null ? exit.getReviewedBy().getFullName() : null)
                .reviewedAt(exit.getReviewedAt())
                .responsibleEmployeeId(exit.getCreatedBy().getId())
                .responsibleEmployeeName(exit.getCreatedBy().getFullName())
                .recordedByUsername(exit.getCreatedBy().getUsername())
                .recordedByName(exit.getCreatedBy().getFullName())
                .notes(exit.getNotes())
                .items(items)
                .build();
    }
}
