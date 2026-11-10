package com.pharma.stock.approval.dto;

import com.pharma.stock.approval.ApprovalRequest;
import com.pharma.stock.approval.ApprovalRequestType;
import com.pharma.stock.approval.ApprovalStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ApprovalRequestResponse {

    private UUID id;
    private ApprovalRequestType requestType;
    private String title;
    private String description;
    private String entityType;
    private UUID entityId;
    private ApprovalStatus status;

    private UUID requestedById;
    private String requestedByName;
    private String requestedByUsername;
    private LocalDateTime requestedAt;

    private UUID reviewedById;
    private String reviewedByName;
    private LocalDateTime reviewedAt;
    private String reviewNotes;

    private LocalDateTime expiresAt;
    private boolean isExpired;
    private String payload;

    public static ApprovalRequestResponse fromEntity(ApprovalRequest req) {
        return ApprovalRequestResponse.builder()
                .id(req.getId())
                .requestType(req.getRequestType())
                .title(req.getTitle())
                .description(req.getDescription())
                .entityType(req.getEntityType())
                .entityId(req.getEntityId())
                .status(req.getStatus())
                .requestedById(req.getRequestedBy() != null ? req.getRequestedBy().getId() : null)
                .requestedByName(req.getRequestedBy() != null ? req.getRequestedBy().getFullName() : null)
                .requestedByUsername(req.getRequestedBy() != null ? req.getRequestedBy().getUsername() : null)
                .requestedAt(req.getRequestedAt())
                .reviewedById(req.getReviewedBy() != null ? req.getReviewedBy().getId() : null)
                .reviewedByName(req.getReviewedBy() != null ? req.getReviewedBy().getFullName() : null)
                .reviewedAt(req.getReviewedAt())
                .reviewNotes(req.getReviewNotes())
                .expiresAt(req.getExpiresAt())
                .isExpired(req.isExpired())
                .payload(req.getPayload())
                .build();
    }
}

