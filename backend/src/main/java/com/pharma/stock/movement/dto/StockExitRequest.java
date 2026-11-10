package com.pharma.stock.movement.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockExitRequest {

    private String reference; // Optional: auto-generated if omitted

    @NotNull(message = "Exit reason is required")
    private String reason;

    private UUID responsibleEmployeeId;
    private String notes;

    @NotEmpty(message = "At least one item must be withdrawn")
    @Valid
    private List<StockExitItemRequest> items;
}
