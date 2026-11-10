package com.pharma.stock.balance;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface StockBalanceRepository extends JpaRepository<StockBalance, UUID> {

    Optional<StockBalance> findByBatchIdAndWarehouseRowId(UUID batchId, UUID warehouseRowId);

    List<StockBalance> findByBatchId(UUID batchId);

    List<StockBalance> findByWarehouseRowId(UUID warehouseRowId);

    List<StockBalance> findByBatchArticleId(UUID articleId);

    @Query("SELECT COALESCE(SUM(sb.quantity), 0) FROM StockBalance sb WHERE sb.batch.article.id = :articleId AND sb.quantity > 0")
    BigDecimal getTotalQuantityByArticleId(@Param("articleId") UUID articleId);

    @Query("SELECT COALESCE(SUM(sb.quantity), 0) FROM StockBalance sb WHERE sb.batch.id = :batchId AND sb.quantity > 0")
    BigDecimal getTotalQuantityByBatchId(@Param("batchId") UUID batchId);

    /**
     * Find balances with quantity > 0 for an article ordered by FEFO (First Expired, First Out)
     */
    @Query("SELECT sb FROM StockBalance sb " +
           "WHERE sb.batch.article.id = :articleId AND sb.quantity > 0 " +
           "ORDER BY sb.batch.expiryDate ASC, sb.createdAt ASC")
    List<StockBalance> findActiveBalancesByArticleFEFO(@Param("articleId") UUID articleId);
}

