package com.pharma.stock.warehouse.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WarehouseRowDto {
    private UUID id;
    private UUID warehouseId;
    private String rowCode;
    private String rowName;
    private String description;
    private Boolean active;
}

