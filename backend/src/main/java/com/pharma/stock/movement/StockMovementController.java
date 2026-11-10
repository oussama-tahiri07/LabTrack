package com.pharma.stock.movement;

import com.pharma.stock.common.ApiResponse;
import com.pharma.stock.movement.dto.MovementHistoryDto;
import com.pharma.stock.movement.dto.StockEntryRequest;
import com.pharma.stock.movement.dto.StockEntryResponse;
import com.pharma.stock.movement.dto.StockExitRequest;
import com.pharma.stock.movement.dto.StockExitResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/movements")
@RequiredArgsConstructor
@Tag(name = "Stock Movements", description = "Endpoints for recording incoming (entries) and outgoing (exits) stock transactions")
public class StockMovementController {

    private final StockMovementService movementService;

    @PostMapping("/entries")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'ADJOINT', 'EMPLOYEE')")
    @Operation(summary = "Register incoming stock entry with batch/lot information")
    public ResponseEntity<ApiResponse<StockEntryResponse>> createStockEntry(
            @Valid @RequestBody StockEntryRequest request) {
        StockEntryResponse response = movementService.recordStockEntry(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Stock entry recorded successfully", response));
    }

    @GetMapping("/entries")
    @Operation(summary = "List all stock entries history")
    public ResponseEntity<ApiResponse<List<StockEntryResponse>>> getAllEntries() {
        return ResponseEntity.ok(ApiResponse.ok(movementService.getAllStockEntries()));
    }

    @GetMapping("/entries/supplier/{supplierId}")
    @Operation(summary = "Consult stock entries associated with a supplier")
    public ResponseEntity<ApiResponse<List<StockEntryResponse>>> getEntriesBySupplier(@PathVariable UUID supplierId) {
        return ResponseEntity.ok(ApiResponse.ok(movementService.getStockEntriesBySupplier(supplierId)));
    }

    @PostMapping("/exits")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'ADJOINT', 'EMPLOYEE')")
    @Operation(summary = "Register outgoing stock exit with strict quantity verification")
    public ResponseEntity<ApiResponse<StockExitResponse>> createStockExit(
            @Valid @RequestBody StockExitRequest request) {
        StockExitResponse response = movementService.recordStockExit(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Stock exit processed successfully", response));
    }

    @GetMapping("/exits")
    @Operation(summary = "List all stock exits history")
    public ResponseEntity<ApiResponse<List<StockExitResponse>>> getAllExits() {
        return ResponseEntity.ok(ApiResponse.ok(movementService.getAllStockExits()));
    }

    @GetMapping("/history")
    @Operation(summary = "Unified chronological history of all stock entries and exits")
    public ResponseEntity<ApiResponse<List<MovementHistoryDto>>> getMovementHistory(
            @RequestParam(defaultValue = "100") int limit) {
        return ResponseEntity.ok(ApiResponse.ok(movementService.getUnifiedMovementHistory(limit)));
    }
}

