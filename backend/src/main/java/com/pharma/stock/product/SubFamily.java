package com.pharma.stock.product;

import com.pharma.stock.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Sous-famille de produits pharmaceutiques rattachée à une Famille parente.
 * Chaque article pharmaceutique est directement connecté par sous-famille.
 */
@Entity
@Table(name = "sub_families", uniqueConstraints = {
    @UniqueConstraint(name = "uk_sub_families_family_code", columnNames = {"family_id", "code"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SubFamily extends BaseEntity {

    @Column(nullable = false, length = 50)
    private String code;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(length = 255)
    private String description;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "family_id", nullable = false)
    private Family family;

    @Builder.Default
    @Column(name = "is_active", nullable = false)
    private boolean active = true;
}

