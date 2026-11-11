package com.pharma.stock.movement.dto;

import com.pharma.stock.approval.ApprovalStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockEntryResponse {
    private UUID id;
    private String deliveryNoteNumber;
    private String reference;
    private UUID supplierId;
    private String supplierCode;
    private String supplierName;
    private LocalDateTime entryDate;
    private ApprovalStatus status;
    private boolean isTemporary;
    private LocalDateTime expiresAt;
    private String reviewedByName;
    private LocalDateTime reviewedAt;
    private String recordedByUsername;
    private String recordedByName;
    private String notes;
    private List<ItemDto> items;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ItemDto {
        private UUID id;
        private UUID articleId;
        private String articleCode;
        private String articleName;
        // Backward compatibility
        private UUID productId;
        private String productCode;
        private String productName;

        private UUID batchId;
        private String batchNumber;
        private LocalDate manufacturingDate;
        private LocalDate expiryDate;

        private UUID warehouseRowId;
        private String rowName;
        private String warehouseName;

        private BigDecimal quantity;
        private BigDecimal unitPrice;
    }
}
