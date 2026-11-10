package com.pharma.stock.movement;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface StockExitRepository extends JpaRepository<StockExit, UUID> {
    Optional<StockExit> findByReference(String reference);
    List<StockExit> findAllByOrderByExitDateDesc();
    boolean existsByReference(String reference);
    boolean existsByCreatedById(UUID userId);

    @Query("SELECT COUNT(se) FROM StockExit se WHERE se.exitDate >= :since")
    long countExitsSince(@Param("since") LocalDateTime since);

    @Query("SELECT COALESCE(SUM(sei.quantity), 0) FROM StockExitItem sei WHERE sei.stockExit.exitDate >= :since")
    BigDecimal sumExitedQuantitySince(@Param("since") LocalDateTime since);
}
