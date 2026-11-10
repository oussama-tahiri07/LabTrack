package com.pharma.stock.product.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SubFamilyDto {
    private UUID id;

    @NotBlank(message = "Le code de la sous-famille est obligatoire")
    private String code;

    @NotBlank(message = "La désignation de la sous-famille est obligatoire")
    private String name;

    private String description;

    @NotNull(message = "La famille parente est obligatoire")
    private UUID familyId;
    private String familyName;
    private String familyCode;

    private Boolean active;
    private Long articleCount;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}

