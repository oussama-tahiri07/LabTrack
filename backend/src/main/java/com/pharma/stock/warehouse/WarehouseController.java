package com.pharma.stock.warehouse;

import com.pharma.stock.common.ApiResponse;
import com.pharma.stock.warehouse.dto.WarehouseDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping({"/warehouses", "/entrepots"})
@RequiredArgsConstructor
@Tag(name = "Warehouses / Entrepôts", description = "Endpoints for managing pharmaceutical storage warehouses, facilities, and predefined rows")
public class WarehouseController {

    private final WarehouseService warehouseService;

    @GetMapping
    @Operation(summary = "List all warehouses / entrepôts")
    public ResponseEntity<ApiResponse<List<WarehouseDto>>> getAllWarehouses(
            @RequestParam(required = false) Boolean activeOnly) {
        return ResponseEntity.ok(ApiResponse.ok(warehouseService.getAllWarehouses(activeOnly)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get warehouse / entrepôt by ID")
    public ResponseEntity<ApiResponse<WarehouseDto>> getWarehouseById(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(warehouseService.getWarehouseById(id)));
    }

    @GetMapping("/{id}/rows")
    @Operation(summary = "Get predefined rows configured for a specific warehouse / entrepôt")
    public ResponseEntity<ApiResponse<List<String>>> getWarehouseRows(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(warehouseService.getWarehouseRows(id)));
    }

    @GetMapping("/{id}/row-details")
    @Operation(summary = "Get detailed warehouse rows with IDs for a specific warehouse / entrepôt")
    public ResponseEntity<ApiResponse<List<com.pharma.stock.warehouse.dto.WarehouseRowDto>>> getWarehouseRowDetails(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(warehouseService.getWarehouseRowDetails(id)));
    }

    @PutMapping("/{id}/rows")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER')")
    @Operation(summary = "Update predefined rows configured for a warehouse (Admin/Manager)")
    public ResponseEntity<ApiResponse<WarehouseDto>> updateWarehouseRows(
            @PathVariable UUID id,
            @RequestBody List<String> rows) {
        return ResponseEntity.ok(ApiResponse.ok("Rows updated successfully", warehouseService.updateWarehouseRows(id, rows)));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER')")
    @Operation(summary = "Create a new warehouse / entrepôt with predefined rows (Admin/Manager)")
    public ResponseEntity<ApiResponse<WarehouseDto>> createWarehouse(@Valid @RequestBody WarehouseDto dto) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Warehouse created successfully", warehouseService.createWarehouse(dto)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER')")
    @Operation(summary = "Update warehouse / entrepôt details (Admin/Manager)")
    public ResponseEntity<ApiResponse<WarehouseDto>> updateWarehouse(
            @PathVariable UUID id,
            @Valid @RequestBody WarehouseDto dto) {
        return ResponseEntity.ok(ApiResponse.ok("Warehouse updated successfully", warehouseService.updateWarehouse(id, dto)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    @Operation(summary = "Deactivate warehouse / entrepôt (Admin only)")
    public ResponseEntity<ApiResponse<Void>> deleteWarehouse(@PathVariable UUID id) {
        warehouseService.deleteWarehouse(id);
        return ResponseEntity.ok(ApiResponse.ok("Warehouse deactivated successfully", null));
    }
}
