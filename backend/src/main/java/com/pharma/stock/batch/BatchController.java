package com.pharma.stock.batch;

import com.pharma.stock.batch.dto.BatchResponse;
import com.pharma.stock.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/batches")
@RequiredArgsConstructor
@Tag(name = "Batches & Expirations", description = "Endpoints for batch tracking, expiration monitoring, and FEFO allocation")
public class BatchController {

    private final BatchService batchService;

    @GetMapping
    @Operation(summary = "List all batches across all articles")
    public ResponseEntity<ApiResponse<List<BatchResponse>>> getAllBatches() {
        return ResponseEntity.ok(ApiResponse.ok(batchService.getAllBatches()));
    }

    @GetMapping({"/article/{articleId}", "/product/{articleId}"})
    @Operation(summary = "List all batches for a specific article")
    public ResponseEntity<ApiResponse<List<BatchResponse>>> getBatchesByArticle(@PathVariable UUID articleId) {
        return ResponseEntity.ok(ApiResponse.ok(batchService.getBatchesByArticle(articleId)));
    }

    @GetMapping({"/article/{articleId}/fefo", "/product/{articleId}/fefo"})
    @Operation(summary = "Get available batches ordered by expiration (FEFO: First Expired, First Out)")
    public ResponseEntity<ApiResponse<List<BatchResponse>>> getFefoBatches(
            @PathVariable UUID articleId,
            @RequestParam(required = false, defaultValue = "false") boolean expiredOnly) {
        if (expiredOnly) {
            return ResponseEntity.ok(ApiResponse.ok(batchService.getExpiredBatchesByArticle(articleId)));
        }
        return ResponseEntity.ok(ApiResponse.ok(batchService.getAvailableBatchesFefo(articleId)));
    }

    @GetMapping("/expiring")
    @Operation(summary = "List batches expiring within N days (default 30)")
    public ResponseEntity<ApiResponse<List<BatchResponse>>> getExpiringBatches(
            @RequestParam(defaultValue = "30") int days) {
        return ResponseEntity.ok(ApiResponse.ok(batchService.getExpiringBatches(days)));
    }

    @GetMapping("/expired")
    @Operation(summary = "List batches that are past their expiration date")
    public ResponseEntity<ApiResponse<List<BatchResponse>>> getExpiredBatches() {
        return ResponseEntity.ok(ApiResponse.ok(batchService.getExpiredBatches()));
    }

    @PatchMapping("/{id}/quality-status")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER')")
    @Operation(summary = "Update batch quality status (CONFORME, QUARANTAINE, REJETE, etc.)")
    public ResponseEntity<ApiResponse<BatchResponse>> updateQualityStatus(
            @PathVariable UUID id,
            @RequestParam String status) {
        return ResponseEntity.ok(ApiResponse.ok("Batch quality status updated", batchService.updateBatchQualityStatus(id, status)));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER')")
    @Operation(summary = "Update batch lifecycle status (ACTIVE, QUARANTINE, RECALLED, EXPIRED, EXHAUSTED)")
    public ResponseEntity<ApiResponse<BatchResponse>> updateStatus(
            @PathVariable UUID id,
            @org.springframework.web.bind.annotation.RequestBody(required = false) com.pharma.stock.batch.dto.BatchStatusUpdateRequest request,
            @RequestParam(required = false) String status) {
        String newStatus;
        if (request != null && request.getStatus() != null) {
            newStatus = request.getStatus().name();
        } else if (status != null && !status.isBlank()) {
            newStatus = status;
        } else {
            newStatus = "ACTIVE";
        }
        return ResponseEntity.ok(ApiResponse.ok("Batch status updated", batchService.updateBatchStatus(id, newStatus)));
    }
}
