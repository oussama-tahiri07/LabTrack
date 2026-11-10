package com.pharma.stock.product;

import com.pharma.stock.common.ApiResponse;
import com.pharma.stock.product.dto.SubFamilyDto;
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
@RequestMapping("/subfamilies")
@RequiredArgsConstructor
@Tag(name = "Sub-Families", description = "Endpoints de gestion des sous-familles de produits pharmaceutiques")
public class SubFamilyController {

    private final SubFamilyService subFamilyService;

    @GetMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'ADJOINT', 'MANAGER', 'EMPLOYEE')")
    @Operation(summary = "Lister les sous-familles", description = "Récupère la liste des sous-familles, optionnellement filtrée par famille ou statut actif")
    public ResponseEntity<ApiResponse<List<SubFamilyDto>>> getAllSubFamilies(
            @RequestParam(required = false) UUID familyId,
            @RequestParam(required = false) Boolean activeOnly) {
        return ResponseEntity.ok(ApiResponse.ok(subFamilyService.getAllSubFamilies(familyId, activeOnly)));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'ADJOINT', 'MANAGER', 'EMPLOYEE')")
    @Operation(summary = "Détail d'une sous-famille")
    public ResponseEntity<ApiResponse<SubFamilyDto>> getSubFamilyById(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(subFamilyService.getSubFamilyById(id)));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    @Operation(summary = "Créer une sous-famille")
    public ResponseEntity<ApiResponse<SubFamilyDto>> createSubFamily(@Valid @RequestBody SubFamilyDto dto) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Sous-famille créée avec succès", subFamilyService.createSubFamily(dto)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    @Operation(summary = "Modifier une sous-famille")
    public ResponseEntity<ApiResponse<SubFamilyDto>> updateSubFamily(
            @PathVariable UUID id,
            @Valid @RequestBody SubFamilyDto dto) {
        return ResponseEntity.ok(ApiResponse.ok("Sous-famille mise à jour avec succès", subFamilyService.updateSubFamily(id, dto)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Operation(summary = "Supprimer définitivement une sous-famille (Super Admin uniquement)")
    public ResponseEntity<ApiResponse<Void>> deleteSubFamily(@PathVariable UUID id) {
        subFamilyService.deleteSubFamily(id);
        return ResponseEntity.ok(ApiResponse.ok("Sous-famille supprimée avec succès", null));
    }
}
