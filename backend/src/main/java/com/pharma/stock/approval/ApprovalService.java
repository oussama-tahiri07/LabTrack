package com.pharma.stock.approval;

import com.pharma.stock.approval.dto.ApprovalRequestResponse;
import com.pharma.stock.approval.dto.ReviewApprovalRequest;
import com.pharma.stock.auth.CustomUserDetails;
import com.pharma.stock.common.ApiException;
import com.pharma.stock.common.ResourceNotFoundException;
import com.pharma.stock.movement.StockMovementService;
import com.pharma.stock.user.Role;
import com.pharma.stock.user.User;
import com.pharma.stock.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Lazy;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class ApprovalService {

    private final ApprovalRequestRepository approvalRequestRepository;
    private final UserRepository userRepository;
    @Lazy
    private final StockMovementService stockMovementService;

    public User getCurrentUser() {
        Object principal = SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        if (principal instanceof CustomUserDetails userDetails) {
            return userRepository.findById(userDetails.getId())
                    .orElseThrow(() -> new ApiException("User not found"));
        }
        throw new ApiException("Authentication required");
    }

    public boolean isAdjoint(User user) {
        return user.getRole() == Role.ROLE_ADJOINT || user.getRole() == Role.ROLE_EMPLOYEE;
    }

    public boolean isAdminOrSuperAdmin(User user) {
        return user.getRole() == Role.ROLE_SUPER_ADMIN || user.getRole() == Role.ROLE_ADMIN || user.getRole() == Role.ROLE_MANAGER;
    }

    @Transactional
    public ApprovalRequest createRequest(
            ApprovalRequestType type,
            String title,
            String description,
            String entityType,
            UUID entityId,
            User requestedBy,
            int validityHours,
            String payloadJson
    ) {
        LocalDateTime now = LocalDateTime.now();
        ApprovalRequest req = ApprovalRequest.builder()
                .requestType(type)
                .title(title)
                .description(description)
                .entityType(entityType)
                .entityId(entityId)
                .status(ApprovalStatus.PENDING)
                .requestedBy(requestedBy)
                .requestedAt(now)
                .expiresAt(now.plusHours(validityHours > 0 ? validityHours : 24))
                .payload(payloadJson)
                .build();

        return approvalRequestRepository.save(req);
    }

    @Transactional(readOnly = true)
    public List<ApprovalRequestResponse> getPendingRequests() {
        checkAndVoidExpiredInternal();
        return approvalRequestRepository.findByStatusOrderByRequestedAtDesc(ApprovalStatus.PENDING)
                .stream()
                .map(ApprovalRequestResponse::fromEntity)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ApprovalRequestResponse> getAllRequests() {
        checkAndVoidExpiredInternal();
        return approvalRequestRepository.findAll().stream()
                .sorted((a, b) -> b.getRequestedAt().compareTo(a.getRequestedAt()))
                .map(ApprovalRequestResponse::fromEntity)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ApprovalRequestResponse> getMyRequests() {
        checkAndVoidExpiredInternal();
        User currentUser = getCurrentUser();
        return approvalRequestRepository.findByRequestedByIdOrderByRequestedAtDesc(currentUser.getId())
                .stream()
                .map(ApprovalRequestResponse::fromEntity)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public long countPending() {
        return approvalRequestRepository.countByStatus(ApprovalStatus.PENDING);
    }

    @Transactional
    public ApprovalRequestResponse approve(UUID requestId, ReviewApprovalRequest reviewReq) {
        User admin = getCurrentUser();
        if (!isAdminOrSuperAdmin(admin)) {
            throw new ApiException("Only Administrators or Super Admin can confirm and approve requests");
        }

        ApprovalRequest req = approvalRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Approval Request", "id", requestId));

        if (req.getStatus() != ApprovalStatus.PENDING) {
            throw new ApiException("Request is no longer pending (Current status: " + req.getStatus() + ")");
        }

        if (req.isExpired()) {
            voidRequest(req, "Request has expired before admin confirmation");
            throw new ApiException("Request has expired and can no longer be confirmed. Content has become void.");
        }

        String notes = reviewReq != null ? reviewReq.getNotes() : null;

        // Execute permanent confirmation based on request type
        if (req.getRequestType() == ApprovalRequestType.STOCK_EXIT && req.getEntityId() != null) {
            stockMovementService.confirmTemporaryExit(req.getEntityId(), admin, notes);
        } else if (req.getRequestType() == ApprovalRequestType.STOCK_ENTRY && req.getEntityId() != null) {
            stockMovementService.confirmTemporaryEntry(req.getEntityId(), admin, notes);
        }

        req.setStatus(ApprovalStatus.APPROVED);
        req.setReviewedBy(admin);
        req.setReviewedAt(LocalDateTime.now());
        req.setReviewNotes(notes);

        ApprovalRequest saved = approvalRequestRepository.save(req);
        log.info("Approval request {} approved by {}", requestId, admin.getUsername());
        return ApprovalRequestResponse.fromEntity(saved);
    }

    @Transactional
    public ApprovalRequestResponse reject(UUID requestId, ReviewApprovalRequest reviewReq) {
        User admin = getCurrentUser();
        if (!isAdminOrSuperAdmin(admin)) {
            throw new ApiException("Only Administrators or Super Admin can reject requests");
        }

        ApprovalRequest req = approvalRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Approval Request", "id", requestId));

        if (req.getStatus() != ApprovalStatus.PENDING) {
            throw new ApiException("Request is no longer pending (Current status: " + req.getStatus() + ")");
        }

        String reason = (reviewReq != null && reviewReq.getNotes() != null && !reviewReq.getNotes().isBlank())
                ? reviewReq.getNotes()
                : "Rejected by Administrator (" + admin.getFullName() + ")";

        voidRequest(req, reason);

        req.setStatus(ApprovalStatus.REJECTED);
        req.setReviewedBy(admin);
        req.setReviewedAt(LocalDateTime.now());
        req.setReviewNotes(reason);

        ApprovalRequest saved = approvalRequestRepository.save(req);
        log.info("Approval request {} rejected by {}", requestId, admin.getUsername());
        return ApprovalRequestResponse.fromEntity(saved);
    }

    @Transactional
    public ApprovalRequestResponse reApproveExpired(UUID requestId, ReviewApprovalRequest reviewReq) {
        User superAdmin = getCurrentUser();
        if (superAdmin.getRole() != Role.ROLE_SUPER_ADMIN) {
            throw new ApiException("Seul le Super Administrateur a le privilège de ré-accepter une demande expirée après 24h.");
        }

        ApprovalRequest req = approvalRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Approval Request", "id", requestId));

        if (req.getStatus() != ApprovalStatus.EXPIRED && req.getStatus() != ApprovalStatus.VOID) {
            throw new ApiException("Cette action est réservée aux demandes expirées ou invalidées (Statut actuel: " + req.getStatus() + ")");
        }

        String notes = (reviewReq != null && reviewReq.getNotes() != null && !reviewReq.getNotes().isBlank())
                ? reviewReq.getNotes()
                : "Ré-acceptation exceptionnelle par le Super Administrateur";

        // Re-execute action if stock exit or entry
        if (req.getRequestType() == ApprovalRequestType.STOCK_EXIT && req.getEntityId() != null) {
            stockMovementService.reExecuteVoidedExit(req.getEntityId(), superAdmin, notes);
        } else if (req.getRequestType() == ApprovalRequestType.STOCK_ENTRY && req.getEntityId() != null) {
            stockMovementService.reExecuteVoidedEntry(req.getEntityId(), superAdmin, notes);
        }

        req.setStatus(ApprovalStatus.APPROVED);
        req.setReviewedBy(superAdmin);
        req.setReviewedAt(LocalDateTime.now());
        req.setReviewNotes("[RÉ-ACCEPTÉ APRÈS EXPIRATION PAR LE SUPER ADMIN] " + notes);

        ApprovalRequest saved = approvalRequestRepository.save(req);
        log.info("Approval request {} re-accepted after expiration by Super Admin {}", requestId, superAdmin.getUsername());
        return ApprovalRequestResponse.fromEntity(saved);
    }

    @Transactional
    public void checkAndVoidExpired() {
        checkAndVoidExpiredInternal();
    }

    private void checkAndVoidExpiredInternal() {
        LocalDateTime now = LocalDateTime.now();
        List<ApprovalRequest> expiredList = approvalRequestRepository.findByStatusAndExpiresAtBefore(ApprovalStatus.PENDING, now);
        for (ApprovalRequest req : expiredList) {
            log.warn("Approval request {} expired without review. Invalidating and voiding content.", req.getId());
            voidRequest(req, "Expired automatically: no Administrator confirmation received within validity period");
            req.setStatus(ApprovalStatus.EXPIRED);
            req.setReviewedAt(now);
            req.setReviewNotes("Expired without admin confirmation. Action invalidated and voided.");
            approvalRequestRepository.save(req);
        }
    }

    private void voidRequest(ApprovalRequest req, String reason) {
        if (req.getRequestType() == ApprovalRequestType.STOCK_EXIT && req.getEntityId() != null) {
            stockMovementService.voidTemporaryExit(req.getEntityId(), req.getReviewedBy(), reason);
        } else if (req.getRequestType() == ApprovalRequestType.STOCK_ENTRY && req.getEntityId() != null) {
            stockMovementService.voidTemporaryEntry(req.getEntityId(), req.getReviewedBy(), reason);
        }
    }
}

