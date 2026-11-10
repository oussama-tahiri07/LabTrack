package com.pharma.stock.warehouse.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WarehouseDto {
    private UUID id;

    @NotBlank(message = "Warehouse code is required")
    private String code;

    @NotBlank(message = "Warehouse name is required")
    private String name;

    private String location;
    private String description;

    @Builder.Default
    private List<String> rows = new ArrayList<>();

    @Builder.Default
    private List<WarehouseRowDto> rowDetails = new ArrayList<>();

    private Boolean active;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
