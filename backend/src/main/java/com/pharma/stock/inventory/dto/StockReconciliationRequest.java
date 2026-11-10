package com.pharma.stock.inventory.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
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
public class StockReconciliationRequest {

    @NotNull(message = "Batch ID is required")
    private UUID batchId;

    private UUID warehouseRowId;

    @NotNull(message = "Actual physical quantity is required")
    @DecimalMin(value = "0.000", message = "Actual physical quantity cannot be negative")
    private BigDecimal actualQuantity;

    @NotBlank(message = "Reconciliation reason is required")
    private String reason;
}
