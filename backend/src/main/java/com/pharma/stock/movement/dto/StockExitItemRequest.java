package com.pharma.stock.movement.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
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
public class StockExitItemRequest {

    private UUID articleId;
    private UUID productId; // Backward compatibility alias

    // Optional: if null, the system automatically uses FEFO (earliest expiry first)
    private UUID batchId;

    // Optional: if null, the system deducts from earliest active row
    private UUID warehouseRowId;

    // Optional: picking strategy override (FEFO, FIFO, SINGLE_BATCH, CLEAN_SWEEP)
    private com.pharma.stock.movement.PickingStrategy pickingStrategy;

    @NotNull(message = "Quantity is required")
    @DecimalMin(value = "0.001", message = "Quantity must be greater than 0")
    private BigDecimal quantity;

    public UUID resolveArticleId() {
        return articleId != null ? articleId : productId;
    }
}
