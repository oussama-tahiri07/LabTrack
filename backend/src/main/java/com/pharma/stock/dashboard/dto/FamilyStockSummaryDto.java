package com.pharma.stock.dashboard.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FamilyStockSummaryDto {
    private UUID familyId;
    private String familyCode;
    private String familyName;
    private String description;
    private long articleCount;
    private BigDecimal totalStock;
    private long lowStockCount;
}

