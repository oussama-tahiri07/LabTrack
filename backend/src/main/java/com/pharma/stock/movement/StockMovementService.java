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
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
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

        StockEntry entry = StockEntry.builder()
                .deliveryNoteNumber(deliveryNote)
                .reference(reference)
                .supplier(supplier)
                .entryDate(request.getEntryDate() != null ? request.getEntryDate() : LocalDateTime.now())
                .createdBy(currentUser)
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
                batch = Batch.builder()
                        .article(article)
                        .batchNumber(cleanBatchNumber)
                        .manufacturingDate(itemReq.getManufacturingDate())
                        .expiryDate(itemReq.getExpiryDate())
                        .qualityStatus(itemReq.getQualityStatus() != null ? itemReq.getQualityStatus() : "CONFORME")
                        .active(true)
                        .build();
                batch = batchRepository.save(batch);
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
                    .build();

            entry.getItems().add(item);
        }

        StockEntry savedEntry = stockEntryRepository.save(entry);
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
                        .build();
                exit.getItems().add(exitItem);

            } else if (itemReq.getBatchId() != null) {
                // Specific batch requested, allocate across rows where batch is present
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
                            .build();
                    exit.getItems().add(exitItem);

                    remainingToDeduct = remainingToDeduct.subtract(toDeduct);
                }

            } else {
                // Automatic FEFO Allocation (First Expired, First Out)
                List<StockBalance> fefoBalances = stockBalanceRepository.findActiveBalancesByArticleFEFO(article.getId());
                BigDecimal totalArticleStock = fefoBalances.stream()
                        .map(StockBalance::getQuantity)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);

                if (totalArticleStock.compareTo(requestedQty) < 0) {
                    throw new ApiException(String.format(
                            "Insufficient total stock for article '%s' (%s). Requested: %s, Available: %s",
                            article.getName(), article.getArticleCode(), requestedQty, totalArticleStock));
                }

                BigDecimal remainingToDeduct = requestedQty;
                for (StockBalance b : fefoBalances) {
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

    @Transactional(readOnly = true)
    public List<StockEntryResponse> getAllEntries() {
        return stockEntryRepository.findAll().stream()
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
        return stockExitRepository.findAll().stream()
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
        List<MovementHistoryDto> history = new ArrayList<>();

        for (StockEntry entry : stockEntryRepository.findAll()) {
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
                        .partyOrReason(entry.getSupplier() != null ? entry.getSupplier().getName() : "Fournisseur")
                        .userFullName(entry.getCreatedBy() != null ? entry.getCreatedBy().getFullName() : "—")
                        .build());
            }
        }

        for (StockExit exit : stockExitRepository.findAll()) {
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

        return StockEntryResponse.builder()
                .id(entry.getId())
                .deliveryNoteNumber(entry.getDeliveryNoteNumber())
                .reference(entry.getReference())
                .supplierId(entry.getSupplier().getId())
                .supplierCode(entry.getSupplier().getCode())
                .supplierName(entry.getSupplier().getName())
                .entryDate(entry.getEntryDate())
                .recordedByUsername(entry.getCreatedBy().getUsername())
                .recordedByName(entry.getCreatedBy().getFullName())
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
