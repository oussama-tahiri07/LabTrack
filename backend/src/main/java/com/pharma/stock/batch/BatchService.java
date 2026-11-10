package com.pharma.stock.batch;

import com.pharma.stock.balance.StockBalanceRepository;
import com.pharma.stock.batch.dto.BatchResponse;
import com.pharma.stock.common.ResourceNotFoundException;
import com.pharma.stock.product.Article;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class BatchService {

    private final BatchRepository batchRepository;
    private final StockBalanceRepository stockBalanceRepository;

    @Transactional(readOnly = true)
    public List<BatchResponse> getAllBatches() {
        return batchRepository.findAll().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<BatchResponse> getBatchesByArticle(UUID articleId) {
        return batchRepository.findByArticleId(articleId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<BatchResponse> getAvailableBatchesFefo(UUID articleId) {
        return batchRepository.findAvailableBatchesFefo(articleId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<BatchResponse> getExpiredBatchesByArticle(UUID articleId) {
        return batchRepository.findExpiredBatchesByArticle(articleId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<BatchResponse> getExpiringBatches(int days) {
        LocalDate today = LocalDate.now();
        LocalDate target = today.plusDays(days);
        return batchRepository.findExpiringBatches(today, target).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<BatchResponse> getExpiredBatches() {
        return batchRepository.findExpiredBatches(LocalDate.now()).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public BatchResponse updateBatchQualityStatus(UUID id, String status) {
        Batch batch = batchRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Batch", "id", id));
        batch.setQualityStatus(status);
        return mapToResponse(batchRepository.save(batch));
    }

    @Transactional
    public BatchResponse updateBatchStatus(UUID id, String status) {
        Batch batch = batchRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Batch", "id", id));
        String cleanStatus = status != null ? status.trim().toUpperCase() : "ACTIVE";
        batch.setStatus(cleanStatus);

        if ("QUARANTINE".equalsIgnoreCase(cleanStatus)) {
            batch.setQualityStatus("QUARANTAINE");
            batch.setActive(false);
        } else if ("RECALLED".equalsIgnoreCase(cleanStatus) || "EXPIRED".equalsIgnoreCase(cleanStatus) || "EXHAUSTED".equalsIgnoreCase(cleanStatus)) {
            batch.setActive(false);
        } else if ("ACTIVE".equalsIgnoreCase(cleanStatus)) {
            batch.setActive(true);
            if ("QUARANTAINE".equalsIgnoreCase(batch.getQualityStatus()) || "REJETE".equalsIgnoreCase(batch.getQualityStatus())) {
                batch.setQualityStatus("CONFORME");
            }
        }
        return mapToResponse(batchRepository.save(batch));
    }

    public BatchResponse mapToResponse(Batch b) {
        LocalDate now = LocalDate.now();
        long daysUntilExpiry = b.getExpiryDate() != null ? ChronoUnit.DAYS.between(now, b.getExpiryDate()) : 0;
        BigDecimal currentStock = stockBalanceRepository.getTotalQuantityByBatchId(b.getId());
        Article art = b.getArticle();
        UUID artId = art != null ? art.getId() : null;
        String artCode = art != null ? art.getArticleCode() : "N/A";
        String artName = art != null ? art.getName() : "Article inconnu";
        String famName = (art != null && art.getFamily() != null) ? art.getFamily().getName() : null;

        int initQty = b.getInitialQuantity() != null && b.getInitialQuantity() > 0
                ? b.getInitialQuantity()
                : (currentStock != null ? currentStock.intValue() : 0);

        String batchStatus = b.getStatus() != null ? b.getStatus() : "ACTIVE";

        return BatchResponse.builder()
                .id(b.getId())
                .articleId(artId)
                .articleCode(artCode)
                .articleName(artName)
                .familyName(famName)
                // Backward compatibility aliases
                .productId(artId)
                .productCode(artCode)
                .productName(artName)
                .batchNumber(b.getBatchNumber())
                .manufacturingDate(b.getManufacturingDate())
                .expiryDate(b.getExpiryDate())
                .qualityStatus(b.getQualityStatus())
                .status(batchStatus)
                .initialQuantity(initQty)
                .storageLocation("Zone Principale")
                .currentStock(currentStock != null ? currentStock : BigDecimal.ZERO)
                .currentQuantity(currentStock != null ? currentStock.intValue() : 0)
                .expired(b.isExpired())
                .daysUntilExpiry(daysUntilExpiry)
                .createdAt(b.getCreatedAt())
                .updatedAt(b.getUpdatedAt())
                .build();
    }
}
