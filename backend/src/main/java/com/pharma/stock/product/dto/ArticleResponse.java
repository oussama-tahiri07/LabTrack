package com.pharma.stock.product.dto;

import com.pharma.stock.product.UnitOfMeasure;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ArticleResponse {
    private UUID id;
    private String articleCode;
    private String code; // Alias for backward compatibility
    private String name;
    private String reference;

    // Family (Category)
    private UUID familyId;
    private String familyName;
    private String familyCode;

    // Sub-Family (Sous-Famille)
    private UUID subFamilyId;
    private String subFamilyName;
    private String subFamilyCode;

    private UnitOfMeasure unitOfMeasure;
    private BigDecimal unitPrice;
    private BigDecimal minStock;
    private BigDecimal maxStock;
    private String description;
    private boolean active;
    private boolean perishable;
    private String defaultPickingStrategy;

    private BigDecimal currentStock;
    private boolean isLowStock;
    private boolean isOverStock;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}

