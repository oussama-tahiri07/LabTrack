package com.pharma.stock.inventory;

import com.pharma.stock.batch.dto.BatchResponse;
import com.pharma.stock.common.ApiResponse;
import com.pharma.stock.inventory.dto.StockAlertDto;
import com.pharma.stock.inventory.dto.StockReconciliationRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/inventory")
@RequiredArgsConstructor
@Tag(name = "Inventory Monitoring", description = "Real-time stock monitoring, low-stock alerts, and physical inventory reconciliation")
public class InventoryController {

    private final InventoryService inventoryService;

    @GetMapping("/alerts/low-stock")
    @Operation(summary = "Get list of products currently at or below minimum safety stock threshold")
    public ResponseEntity<ApiResponse<List<StockAlertDto>>> getLowStockAlerts() {
        return ResponseEntity.ok(ApiResponse.ok(inventoryService.getLowStockAlerts()));
    }

    @GetMapping("/alerts/expirations")
    @Operation(summary = "Get list of batches expiring within specified threshold (default 30 days)")
    public ResponseEntity<ApiResponse<List<BatchResponse>>> getExpirationAlerts(
            @RequestParam(defaultValue = "30") int days) {
        return ResponseEntity.ok(ApiResponse.ok(inventoryService.getExpirationAlerts(days)));
    }

    @PostMapping("/reconcile")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER')")
    @Operation(summary = "Reconcile physical inventory count for a specific batch (Super Admin/Admin/Manager)")
    public ResponseEntity<ApiResponse<BatchResponse>> reconcileStock(
            @Valid @RequestBody StockReconciliationRequest request) {
        BatchResponse response = inventoryService.reconcilePhysicalStock(request);
        return ResponseEntity.ok(ApiResponse.ok("Batch stock reconciled successfully", response));
    }
}

