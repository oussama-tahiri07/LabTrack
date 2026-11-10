package com.pharma.stock.inventory.dto;

import com.pharma.stock.product.UnitOfMeasure;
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
public class StockAlertDto {
    private UUID articleId;
    private String articleCode;
    private String articleName;
    private String reference;

    // Backward compatibility aliases
    private UUID productId;
    private String productCode;
    private String productName;

    private String familyName;
    private String categoryName; // alias
    private UnitOfMeasure unitOfMeasure;
    private BigDecimal currentStock;
    private BigDecimal minStock;
    private BigDecimal maxStock;
    private BigDecimal deficit;

    // integer compatibility getters
    public int getCurrentStockInt() {
        return currentStock != null ? currentStock.intValue() : 0;
    }
}
