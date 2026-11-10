package com.pharma.stock.dashboard;

import com.pharma.stock.balance.StockBalance;
import com.pharma.stock.balance.StockBalanceRepository;
import com.pharma.stock.batch.BatchRepository;
import com.pharma.stock.dashboard.dto.DashboardStatsDto;
import com.pharma.stock.inventory.InventoryService;
import com.pharma.stock.movement.StockEntryRepository;
import com.pharma.stock.movement.StockExitRepository;
import com.pharma.stock.product.Article;
import com.pharma.stock.product.ArticleRepository;
import com.pharma.stock.product.FamilyRepository;
import com.pharma.stock.supplier.SupplierRepository;
import com.pharma.stock.warehouse.WarehouseRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.PrintWriter;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final ArticleRepository articleRepository;
    private final FamilyRepository familyRepository;
    private final WarehouseRepository warehouseRepository;
    private final SupplierRepository supplierRepository;
    private final BatchRepository batchRepository;
    private final StockBalanceRepository stockBalanceRepository;
    private final StockEntryRepository stockEntryRepository;
    private final StockExitRepository stockExitRepository;
    private final InventoryService inventoryService;

    @Transactional(readOnly = true)
    public DashboardStatsDto getDashboardStatistics() {
        LocalDate today = LocalDate.now();
        LocalDate in30Days = today.plusDays(30);
        LocalDateTime thirtyDaysAgo = LocalDateTime.now().minusDays(30);

        List<StockBalance> allBalances = stockBalanceRepository.findAll();
        BigDecimal totalUnits = allBalances.stream()
                .map(StockBalance::getQuantity)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long lowStockCount = inventoryService.getLowStockAlerts().size();
        long expiringCount = batchRepository.findExpiringBatches(today, in30Days).size();
        long expiredCount = batchRepository.findExpiredBatches(today).size();

        long entriesLast30Days = stockEntryRepository.countEntriesSince(thirtyDaysAgo);
        BigDecimal unitsEnteredLast30Days = stockEntryRepository.sumEnteredQuantitySince(thirtyDaysAgo);

        long exitsLast30Days = stockExitRepository.countExitsSince(thirtyDaysAgo);
        BigDecimal unitsExitedLast30Days = stockExitRepository.sumExitedQuantitySince(thirtyDaysAgo);

        long totalArticles = articleRepository.count();

        // Group and summarize inventory by product families
        List<com.pharma.stock.product.Family> allFamilies = familyRepository.findAll();
        List<com.pharma.stock.dashboard.dto.FamilyStockSummaryDto> familySummaries = new java.util.ArrayList<>();

        for (com.pharma.stock.product.Family fam : allFamilies) {
            List<Article> familyArticles = articleRepository.findByFamilyId(fam.getId());
            BigDecimal famStock = BigDecimal.ZERO;
            long famLowStock = 0;

            for (Article a : familyArticles) {
                BigDecimal s = stockBalanceRepository.getTotalQuantityByArticleId(a.getId());
                if (s != null) famStock = famStock.add(s);
                BigDecimal min = a.getMinStock() != null ? a.getMinStock() : BigDecimal.ZERO;
                if (min.compareTo(BigDecimal.ZERO) > 0 && (s == null || s.compareTo(min) <= 0)) {
                    famLowStock++;
                }
            }

            familySummaries.add(com.pharma.stock.dashboard.dto.FamilyStockSummaryDto.builder()
                    .familyId(fam.getId())
                    .familyCode(fam.getCode())
                    .familyName(fam.getName())
                    .description(fam.getDescription())
                    .articleCount(familyArticles.size())
                    .totalStock(famStock)
                    .lowStockCount(famLowStock)
                    .build());
        }

        return DashboardStatsDto.builder()
                .totalArticles(totalArticles)
                .totalProducts(totalArticles)
                .totalFamilies(familyRepository.count())
                .totalWarehouses(warehouseRepository.count())
                .totalSuppliers(supplierRepository.count())
                .totalBatches(batchRepository.count())
                .totalStockUnits(totalUnits)
                .lowStockAlertsCount(lowStockCount)
                .expiringBatchesCount(expiringCount)
                .expiredBatchesCount(expiredCount)
                .totalEntriesLast30Days(entriesLast30Days)
                .totalUnitsEnteredLast30Days(unitsEnteredLast30Days != null ? unitsEnteredLast30Days : BigDecimal.ZERO)
                .totalExitsLast30Days(exitsLast30Days)
                .totalUnitsExitedLast30Days(unitsExitedLast30Days != null ? unitsExitedLast30Days : BigDecimal.ZERO)
                .familySummaries(familySummaries)
                .build();
    }

    @Transactional(readOnly = true)
    public ByteArrayInputStream exportInventoryCsv() {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        PrintWriter writer = new PrintWriter(out);

        // CSV Header with Article Code, Name, Reference, Family, Unit, Stock, Min, Max, Price (DH)
        writer.println("Article Code,Name,Reference,Family,Unit,Current Stock,Min Stock,Max Stock,Status,Unit Price (DH)");

        List<Article> articles = articleRepository.findAll();
        for (Article article : articles) {
            BigDecimal stock = stockBalanceRepository.getTotalQuantityByArticleId(article.getId());
            if (stock == null) stock = BigDecimal.ZERO;

            BigDecimal minStock = article.getMinStock() != null ? article.getMinStock() : BigDecimal.ZERO;
            String status = (minStock.compareTo(BigDecimal.ZERO) > 0 && stock.compareTo(minStock) <= 0)
                    ? "LOW STOCK" : "NORMAL";

            String familyName = article.getFamily() != null ? article.getFamily().getName().replace("\"", "\"\"") : "";
            String ref = article.getReference() != null ? article.getReference().replace("\"", "\"\"") : "";

            writer.printf("\"%s\",\"%s\",\"%s\",\"%s\",\"%s\",%s,%s,%s,\"%s\",%s%n",
                    article.getArticleCode(),
                    article.getName().replace("\"", "\"\""),
                    ref,
                    familyName,
                    article.getUnitOfMeasure(),
                    stock.toPlainString(),
                    minStock.toPlainString(),
                    article.getMaxStock() != null ? article.getMaxStock().toPlainString() : "0",
                    status,
                    article.getUnitPrice() != null ? article.getUnitPrice().toPlainString() : "0.00"
            );
        }

        writer.flush();
        return new ByteArrayInputStream(out.toByteArray());
    }
}
