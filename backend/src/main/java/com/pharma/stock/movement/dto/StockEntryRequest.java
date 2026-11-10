package com.pharma.stock.movement.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockEntryRequest {

    private String deliveryNoteNumber;
    private String reference;

    @NotNull(message = "Supplier ID is required")
    private UUID supplierId;

    private LocalDateTime entryDate;
    private String notes;

    @NotEmpty(message = "At least one item is required")
    @Valid
    private List<StockEntryItemRequest> items;

    public String resolveDeliveryNoteNumber() {
        if (deliveryNoteNumber != null && !deliveryNoteNumber.trim().isEmpty()) {
            return deliveryNoteNumber.trim();
        }
        return reference != null && !reference.trim().isEmpty() ? reference.trim() : null;
    }
}
