package com.pharma.stock.movement;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface StockEntryRepository extends JpaRepository<StockEntry, UUID> {
    Optional<StockEntry> findByReference(String reference);
    List<StockEntry> findBySupplierIdOrderByEntryDateDesc(UUID supplierId);
    boolean existsBySupplierId(UUID supplierId);
    List<StockEntry> findAllByOrderByEntryDateDesc();
    boolean existsByReference(String reference);
    boolean existsByCreatedById(UUID userId);

    @Query("SELECT COUNT(se) FROM StockEntry se WHERE se.entryDate >= :since")
    long countEntriesSince(@Param("since") LocalDateTime since);

    @Query("SELECT COALESCE(SUM(sei.quantity), 0) FROM StockEntryItem sei WHERE sei.stockEntry.entryDate >= :since")
    BigDecimal sumEnteredQuantitySince(@Param("since") LocalDateTime since);

    @Modifying
    @Query("UPDATE StockEntry se SET se.supplier = null, " +
           "se.supplierName = COALESCE(se.supplierName, :supplierName), " +
           "se.supplierCode = COALESCE(se.supplierCode, :supplierCode) " +
           "WHERE se.supplier.id = :supplierId")
    void detachSupplierFromEntries(@Param("supplierId") UUID supplierId,
                                  @Param("supplierName") String supplierName,
                                  @Param("supplierCode") String supplierCode);
}
