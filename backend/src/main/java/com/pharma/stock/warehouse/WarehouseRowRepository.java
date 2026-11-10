package com.pharma.stock.warehouse;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface WarehouseRowRepository extends JpaRepository<WarehouseRow, UUID> {
    List<WarehouseRow> findByWarehouseId(UUID warehouseId);
    List<WarehouseRow> findByWarehouseIdAndActiveTrue(UUID warehouseId);
    Optional<WarehouseRow> findByWarehouseIdAndRowCode(UUID warehouseId, String rowCode);
}

