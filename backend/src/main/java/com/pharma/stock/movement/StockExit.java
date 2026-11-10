package com.pharma.stock.movement;

import com.pharma.stock.approval.ApprovalStatus;
import com.pharma.stock.common.BaseEntity;
import com.pharma.stock.user.User;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "stock_exits")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StockExit extends BaseEntity {

    @Column(name = "reference", length = 50)
    private String reference;

    @Column(name = "exit_date", nullable = false)
    @Builder.Default
    private LocalDateTime exitDate = LocalDateTime.now();

    @Column(nullable = false, length = 100)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    @Builder.Default
    private ApprovalStatus status = ApprovalStatus.APPROVED;

    @Column(name = "is_temporary", nullable = false)
    @Builder.Default
    private boolean isTemporary = false;

    @Column(name = "expires_at")
    private LocalDateTime expiresAt;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "reviewed_by")
    private User reviewedBy;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "created_by", nullable = false)
    private User createdBy;

    /**
     * Backward-compatibility column mappings for legacy database schema
     */
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "recorded_by")
    private User recordedBy;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "responsible_employee_id")
    private User responsibleEmployee;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @OneToMany(mappedBy = "stockExit", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<StockExitItem> items = new ArrayList<>();

    public void addItem(StockExitItem item) {
        items.add(item);
        item.setStockExit(this);
    }
}
