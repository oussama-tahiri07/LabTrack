package com.pharma.stock.batch.dto;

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
public class BatchResponse {
    private UUID id;
    private UUID articleId;
    private String articleCode;
    private String articleName;
    private String familyName;
    private String subFamilyName;

    // Backward compatibility aliases
    private UUID productId;
    private String productCode;
    private String productName;

    private String batchNumber;
    private LocalDate manufacturingDate;
    private LocalDate expiryDate;
    private String qualityStatus;
    private String status;
    private Integer initialQuantity;
    private String storageLocation;
    private BigDecimal currentStock;
    private int currentQuantity; // integer alias

    private boolean expired;
    private long daysUntilExpiry;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
