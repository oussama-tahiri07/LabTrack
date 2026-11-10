package com.pharma.stock.product;

import com.pharma.stock.common.ApiResponse;
import com.pharma.stock.product.dto.FamilyDto;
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
@RequestMapping({"/families", "/categories"})
@RequiredArgsConstructor
@Tag(name = "Product Families", description = "Endpoints for managing pharmaceutical product families (categories)")
public class FamilyController {

    private final FamilyService familyService;

    @GetMapping
    @Operation(summary = "List all product families (categories)")
    public ResponseEntity<ApiResponse<List<FamilyDto>>> getAllFamilies(
            @RequestParam(required = false) Boolean activeOnly) {
        return ResponseEntity.ok(ApiResponse.ok(familyService.getAllFamilies(activeOnly)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get product family by ID")
    public ResponseEntity<ApiResponse<FamilyDto>> getFamilyById(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(familyService.getFamilyById(id)));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER')")
    @Operation(summary = "Create a new product family (Admin/Manager)")
    public ResponseEntity<ApiResponse<FamilyDto>> createFamily(@Valid @RequestBody FamilyDto dto) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Product family created successfully", familyService.createFamily(dto)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER')")
    @Operation(summary = "Update product family (Admin/Manager)")
    public ResponseEntity<ApiResponse<FamilyDto>> updateFamily(
            @PathVariable UUID id,
            @Valid @RequestBody FamilyDto dto) {
        return ResponseEntity.ok(ApiResponse.ok("Product family updated successfully", familyService.updateFamily(id, dto)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Operation(summary = "Supprimer définitivement une famille (Super Admin uniquement)")
    public ResponseEntity<ApiResponse<Void>> deleteFamily(@PathVariable UUID id) {
        familyService.deleteFamily(id);
        return ResponseEntity.ok(ApiResponse.ok("Famille d'articles supprimée avec succès", null));
    }
}

