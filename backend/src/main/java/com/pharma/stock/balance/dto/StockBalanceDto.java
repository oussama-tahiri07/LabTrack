package com.pharma.stock.balance.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockBalanceDto {
    private UUID id;
    private UUID batchId;
    private String batchNumber;
    private LocalDate expiryDate;
    private String qualityStatus;

    private UUID articleId;
    private String articleCode;
    private String articleName;

    private UUID warehouseRowId;
    private String rowCode;
    private String rowName;
    private UUID warehouseId;
    private String warehouseName;

    private BigDecimal quantity;
    private LocalDateTime updatedAt;
}

