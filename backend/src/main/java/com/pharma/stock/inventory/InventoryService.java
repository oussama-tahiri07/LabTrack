package com.pharma.stock.inventory;

import com.pharma.stock.balance.StockBalance;
import com.pharma.stock.balance.StockBalanceRepository;
import com.pharma.stock.batch.Batch;
import com.pharma.stock.batch.BatchRepository;
import com.pharma.stock.batch.BatchService;
import com.pharma.stock.batch.dto.BatchResponse;
import com.pharma.stock.common.ApiException;
import com.pharma.stock.common.ResourceNotFoundException;
import com.pharma.stock.inventory.dto.StockAlertDto;
import com.pharma.stock.inventory.dto.StockReconciliationRequest;
import com.pharma.stock.product.Article;
import com.pharma.stock.product.ArticleRepository;
import com.pharma.stock.warehouse.WarehouseRow;
import com.pharma.stock.warehouse.WarehouseRowRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class InventoryService {

    private final ArticleRepository articleRepository;
    private final BatchRepository batchRepository;
    private final BatchService batchService;
    private final StockBalanceRepository stockBalanceRepository;
    private final WarehouseRowRepository warehouseRowRepository;

    @Transactional(readOnly = true)
    public List<StockAlertDto> getLowStockAlerts() {
        List<Article> activeArticles = articleRepository.findByActiveTrue();
        List<StockAlertDto> alerts = new ArrayList<>();

        for (Article article : activeArticles) {
            BigDecimal currentStock = stockBalanceRepository.getTotalQuantityByArticleId(article.getId());
            if (currentStock == null) currentStock = BigDecimal.ZERO;

            BigDecimal minStock = article.getMinStock() != null ? article.getMinStock() : BigDecimal.ZERO;

            if (minStock.compareTo(BigDecimal.ZERO) > 0 && currentStock.compareTo(minStock) <= 0) {
                String familyName = article.getFamily() != null ? article.getFamily().getName() : "";
                alerts.add(StockAlertDto.builder()
                        .articleId(article.getId())
                        .articleCode(article.getArticleCode())
                        .articleName(article.getName())
                        .reference(article.getReference())
                        .productId(article.getId())
                        .productCode(article.getArticleCode())
                        .productName(article.getName())
                        .familyName(familyName)
                        .categoryName(familyName)
                        .unitOfMeasure(article.getUnitOfMeasure())
                        .currentStock(currentStock)
                        .minStock(minStock)
                        .maxStock(article.getMaxStock())
                        .deficit(minStock.subtract(currentStock))
                        .build());
            }
        }

        return alerts;
    }

    @Transactional(readOnly = true)
    public List<BatchResponse> getExpirationAlerts(int daysThreshold) {
        return batchService.getExpiringBatches(daysThreshold);
    }

    @Transactional
    public BatchResponse reconcilePhysicalStock(StockReconciliationRequest request) {
        Batch batch = batchRepository.findById(request.getBatchId())
                .orElseThrow(() -> new ResourceNotFoundException("Batch", "id", request.getBatchId()));

        WarehouseRow row;
        if (request.getWarehouseRowId() != null) {
            row = warehouseRowRepository.findById(request.getWarehouseRowId())
                    .orElseThrow(() -> new ResourceNotFoundException("Warehouse Row", "id", request.getWarehouseRowId()));
        } else {
            List<StockBalance> balances = stockBalanceRepository.findByBatchId(batch.getId());
            if (!balances.isEmpty()) {
                row = balances.get(0).getWarehouseRow();
            } else {
                List<WarehouseRow> allRows = warehouseRowRepository.findAll();
                if (allRows.isEmpty()) {
                    throw new ApiException("No warehouse rows available for reconciliation");
                }
                row = allRows.get(0);
            }
        }

        StockBalance balance = stockBalanceRepository
                .findByBatchIdAndWarehouseRowId(batch.getId(), row.getId())
                .orElse(null);

        if (balance == null) {
            balance = StockBalance.builder()
                    .batch(batch)
                    .warehouseRow(row)
                    .quantity(request.getActualQuantity())
                    .updatedAt(LocalDateTime.now())
                    .build();
        } else {
            balance.setQuantity(request.getActualQuantity());
            balance.setUpdatedAt(LocalDateTime.now());
        }

        stockBalanceRepository.save(balance);
        return batchService.mapToResponse(batch);
    }
}
