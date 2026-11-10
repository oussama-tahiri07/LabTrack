package com.pharma.stock.approval;

import com.pharma.stock.approval.dto.ApprovalRequestResponse;
import com.pharma.stock.approval.dto.ReviewApprovalRequest;
import com.pharma.stock.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping({"/approvals", "/api/approvals"})
@RequiredArgsConstructor
@Tag(name = "Approval Workflow", description = "Adjoint validation requests and Admin confirmation")
public class ApprovalController {

    private final ApprovalService approvalService;

    @GetMapping("/pending")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'ADJOINT', 'MANAGER', 'EMPLOYEE')")
    @Operation(summary = "Get all pending approval requests submitted by adjoints")
    public ResponseEntity<ApiResponse<List<ApprovalRequestResponse>>> getPending() {
        return ResponseEntity.ok(ApiResponse.ok(approvalService.getPendingRequests()));
    }

    @GetMapping("/all")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'ADJOINT', 'MANAGER', 'EMPLOYEE')")
    @Operation(summary = "Get full approval history (all statuses)")
    public ResponseEntity<ApiResponse<List<ApprovalRequestResponse>>> getAll() {
        return ResponseEntity.ok(ApiResponse.ok(approvalService.getAllRequests()));
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'ADJOINT', 'MANAGER', 'EMPLOYEE')")
    @Operation(summary = "Get approval requests submitted by the logged-in user")
    public ResponseEntity<ApiResponse<List<ApprovalRequestResponse>>> getMyRequests() {
        return ResponseEntity.ok(ApiResponse.ok(approvalService.getMyRequests()));
    }

    @GetMapping("/count-pending")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'ADJOINT', 'MANAGER', 'EMPLOYEE')")
    @Operation(summary = "Count pending requests for notification badges")
    public ResponseEntity<ApiResponse<Map<String, Long>>> countPending() {
        return ResponseEntity.ok(ApiResponse.ok(Map.of("count", approvalService.countPending())));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER')")
    @Operation(summary = "Admin or Super Admin approves and permanently confirms a request")
    public ResponseEntity<ApiResponse<ApprovalRequestResponse>> approve(
            @PathVariable UUID id,
            @RequestBody(required = false) ReviewApprovalRequest reviewReq
    ) {
        ApprovalRequestResponse res = approvalService.approve(id, reviewReq);
        return ResponseEntity.ok(ApiResponse.ok("Request confirmed and permanently executed", res));
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER')")
    @Operation(summary = "Admin or Super Admin denies a request and voids the provisional content")
    public ResponseEntity<ApiResponse<ApprovalRequestResponse>> reject(
            @PathVariable UUID id,
            @RequestBody(required = false) ReviewApprovalRequest reviewReq
    ) {
        ApprovalRequestResponse res = approvalService.reject(id, reviewReq);
        return ResponseEntity.ok(ApiResponse.ok("Request rejected. Action invalidated and content voided", res));
    }

    @PostMapping("/{id}/re-approve")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Operation(summary = "Super Admin re-accepts an expired or voided request even after 24h")
    public ResponseEntity<ApiResponse<ApprovalRequestResponse>> reApprove(
            @PathVariable UUID id,
            @RequestBody(required = false) ReviewApprovalRequest reviewReq
    ) {
        ApprovalRequestResponse res = approvalService.reApproveExpired(id, reviewReq);
        return ResponseEntity.ok(ApiResponse.ok("Demande ré-acceptée avec succès par le Super Admin", res));
    }

    @PostMapping("/check-expired")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER')")
    @Operation(summary = "Scan and invalidate all requests past their expiration time")
    public ResponseEntity<ApiResponse<String>> checkExpired() {
        approvalService.checkAndVoidExpired();
        return ResponseEntity.ok(ApiResponse.ok("Expired requests checked and voided successfully"));
    }
}

