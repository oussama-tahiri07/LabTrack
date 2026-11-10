package com.pharma.stock.product;

import com.pharma.stock.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "articles")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Article extends BaseEntity {

    @Column(name = "article_code", nullable = false, unique = true, length = 50)
    private String articleCode;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(length = 100)
    private String reference;

    /**
     * Article Family (Category)
     */
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "family_id")
    private Family family;

    /**
     * Article Sub-Family (Sous-Famille de rattachement)
     */
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "sub_family_id")
    private SubFamily subFamily;

    @Enumerated(EnumType.STRING)
    @Column(name = "unit_of_measure", length = 30)
    @Builder.Default
    private UnitOfMeasure unitOfMeasure = UnitOfMeasure.BOX;

    @Column(name = "unit_price", precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal unitPrice = BigDecimal.ZERO;

    @Column(name = "min_stock", precision = 14, scale = 3)
    @Builder.Default
    private BigDecimal minStock = BigDecimal.ZERO;

    @Column(name = "max_stock", precision = 14, scale = 3)
    @Builder.Default
    private BigDecimal maxStock = BigDecimal.ZERO;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Builder.Default
    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Builder.Default
    @Column(name = "is_perishable")
    private boolean perishable = true;

    @Enumerated(EnumType.STRING)
    @Column(name = "default_picking_strategy", length = 30)
    @Builder.Default
    private com.pharma.stock.movement.PickingStrategy defaultPickingStrategy = com.pharma.stock.movement.PickingStrategy.FEFO;

    // Backward compatibility helper for code
    public String getCode() {
        return articleCode;
    }

    public void setCode(String code) {
        this.articleCode = code;
    }
}

