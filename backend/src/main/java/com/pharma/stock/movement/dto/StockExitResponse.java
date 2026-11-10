package com.pharma.stock.movement.dto;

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
public class StockExitResponse {
    private UUID id;
    private String reference;
    private LocalDateTime exitDate;
    private String reason;
    private UUID responsibleEmployeeId;
    private String responsibleEmployeeName;
    private String recordedByUsername;
    private String recordedByName;
    private String notes;
    private String status;
    private Boolean isTemporary;
    private LocalDateTime expiresAt;
    private String reviewedByName;
    private LocalDateTime reviewedAt;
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
        private LocalDate expiryDate;

        private UUID warehouseRowId;
        private String rowName;
        private String warehouseName;

        private BigDecimal quantity;
        private String pickingStrategy;
    }
}
