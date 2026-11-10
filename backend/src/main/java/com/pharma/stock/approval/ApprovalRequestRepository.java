package com.pharma.stock.approval;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ApprovalRequestRepository extends JpaRepository<ApprovalRequest, UUID> {

    List<ApprovalRequest> findByStatusOrderByRequestedAtDesc(ApprovalStatus status);

    List<ApprovalRequest> findByRequestedByIdOrderByRequestedAtDesc(UUID requestedById);

    Optional<ApprovalRequest> findByEntityTypeAndEntityId(String entityType, UUID entityId);

    long countByStatus(ApprovalStatus status);

    boolean existsByRequestedById(UUID requestedById);

    boolean existsByReviewedById(UUID reviewedById);

    List<ApprovalRequest> findByStatusAndExpiresAtBefore(ApprovalStatus status, LocalDateTime now);
}

