package com.pharma.stock.dashboard.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DashboardStatsDto {
    private long totalArticles;
    private long totalProducts; // Backward compatibility alias
    private long totalFamilies;
    private long totalWarehouses;
    private long totalSuppliers;
    private long totalBatches;
    private BigDecimal totalStockUnits;
    private long lowStockAlertsCount;
    private long expiringBatchesCount;
    private long expiredBatchesCount;
    private long totalEntriesLast30Days;
    private BigDecimal totalUnitsEnteredLast30Days;
    private long totalExitsLast30Days;
    private BigDecimal totalUnitsExitedLast30Days;
    private java.util.List<FamilyStockSummaryDto> familySummaries;
}
