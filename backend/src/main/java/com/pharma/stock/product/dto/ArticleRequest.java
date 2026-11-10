package com.pharma.stock.product.dto;

import com.pharma.stock.product.UnitOfMeasure;
import jakarta.validation.constraints.NotBlank;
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
public class ArticleRequest {

    private String articleCode;
    private String code; // Alias for backward compatibility

    @NotBlank(message = "Article name is required")
    private String name;

    private String reference;
    private UUID familyId;
    private UUID subFamilyId;
    private UnitOfMeasure unitOfMeasure;
    private BigDecimal unitPrice;
    private BigDecimal minStock;
    private BigDecimal maxStock;
    private String description;
    private Boolean active;
    private Boolean perishable;
    private com.pharma.stock.movement.PickingStrategy defaultPickingStrategy;

    public String resolveArticleCode() {
        if (articleCode != null && !articleCode.trim().isEmpty()) {
            return articleCode.trim();
        }
        return code != null ? code.trim() : null;
    }
}

