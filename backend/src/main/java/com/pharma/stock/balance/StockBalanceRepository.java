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
     * Find available non-expired balances with quantity > 0 for an article ordered by FEFO (First Expired, First Out)
     */
    @Query("SELECT sb FROM StockBalance sb " +
           "WHERE sb.batch.article.id = :articleId " +
           "  AND sb.quantity > 0 " +
           "  AND sb.batch.active = true " +
           "  AND (sb.batch.expiryDate IS NULL OR sb.batch.expiryDate >= CURRENT_DATE) " +
           "ORDER BY sb.batch.expiryDate ASC, sb.createdAt ASC")
    List<StockBalance> findActiveBalancesByArticleFEFO(@Param("articleId") UUID articleId);

    /**
     * Find available balances with quantity > 0 for an article ordered by FIFO (First In, First Out by entry/arrival date)
     */
    @Query("SELECT sb FROM StockBalance sb " +
           "WHERE sb.batch.article.id = :articleId " +
           "  AND sb.quantity > 0 " +
           "  AND sb.batch.active = true " +
           "  AND (sb.batch.article.perishable = false OR sb.batch.expiryDate IS NULL OR sb.batch.expiryDate >= CURRENT_DATE) " +
           "ORDER BY (SELECT COALESCE(MIN(sei.stockEntry.entryDate), sb.createdAt) FROM StockEntryItem sei WHERE sei.batch.id = sb.batch.id AND sei.warehouseRow.id = sb.warehouseRow.id) ASC, sb.createdAt ASC")
    List<StockBalance> findActiveBalancesByArticleFIFO(@Param("articleId") UUID articleId);

    /**
     * Find expired balances with quantity > 0 for an article (used specifically for destruction / expired disposal)
     */
    @Query("SELECT sb FROM StockBalance sb " +
           "WHERE sb.batch.article.id = :articleId " +
           "  AND sb.quantity > 0 " +
           "  AND sb.batch.active = true " +
           "  AND sb.batch.expiryDate < CURRENT_DATE " +
           "ORDER BY sb.batch.expiryDate ASC, sb.createdAt ASC")
    List<StockBalance> findExpiredBalancesByArticleFEFO(@Param("articleId") UUID articleId);

    /**
     * Total available non-expired quantity for an article
     */
    @Query("SELECT COALESCE(SUM(sb.quantity), 0) FROM StockBalance sb " +
           "WHERE sb.batch.article.id = :articleId " +
           "  AND sb.quantity > 0 " +
           "  AND sb.batch.active = true " +
           "  AND (sb.batch.expiryDate IS NULL OR sb.batch.expiryDate >= CURRENT_DATE)")
    BigDecimal getNonExpiredQuantityByArticleId(@Param("articleId") UUID articleId);

    /**
     * Total expired quantity for an article
     */
    @Query("SELECT COALESCE(SUM(sb.quantity), 0) FROM StockBalance sb " +
           "WHERE sb.batch.article.id = :articleId " +
           "  AND sb.quantity > 0 " +
           "  AND sb.batch.active = true " +
           "  AND sb.batch.expiryDate < CURRENT_DATE")
    BigDecimal getExpiredQuantityByArticleId(@Param("articleId") UUID articleId);
}

