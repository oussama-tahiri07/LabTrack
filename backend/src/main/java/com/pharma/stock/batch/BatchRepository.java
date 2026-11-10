package com.pharma.stock.batch;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface BatchRepository extends JpaRepository<Batch, UUID> {

    Optional<Batch> findByArticleIdAndBatchNumber(UUID articleId, String batchNumber);

    List<Batch> findByArticleId(UUID articleId);

    // FEFO: First Expired, First Out - non-expired batches ordered by expiry date ascending
    @Query("SELECT b FROM Batch b WHERE b.article.id = :articleId AND b.active = true AND (b.expiryDate IS NULL OR b.expiryDate >= CURRENT_DATE) ORDER BY b.expiryDate ASC")
    List<Batch> findAvailableBatchesFefo(@Param("articleId") UUID articleId);

    // Expired batches for a specific article
    @Query("SELECT b FROM Batch b WHERE b.article.id = :articleId AND b.active = true AND b.expiryDate < CURRENT_DATE ORDER BY b.expiryDate ASC")
    List<Batch> findExpiredBatchesByArticle(@Param("articleId") UUID articleId);

    // Expiring batches between today and target date
    @Query("SELECT b FROM Batch b WHERE b.active = true AND b.expiryDate BETWEEN :today AND :targetDate ORDER BY b.expiryDate ASC")
    List<Batch> findExpiringBatches(@Param("today") LocalDate today, @Param("targetDate") LocalDate targetDate);

    // Already expired batches
    @Query("SELECT b FROM Batch b WHERE b.expiryDate < :today AND b.active = true")
    List<Batch> findExpiredBatches(@Param("today") LocalDate today);

    // Backward compatibility helpers
    default Optional<Batch> findByProductIdAndBatchNumber(UUID productId, String batchNumber) {
        return findByArticleIdAndBatchNumber(productId, batchNumber);
    }

    default List<Batch> findByProductId(UUID productId) {
        return findByArticleId(productId);
    }
}
