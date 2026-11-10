package com.pharma.stock.batch.dto;

import com.pharma.stock.batch.BatchStatus;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BatchStatusUpdateRequest {
    @NotNull(message = "Batch status is required")
    private BatchStatus status;
}

