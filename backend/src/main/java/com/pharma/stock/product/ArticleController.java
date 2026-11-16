package com.pharma.stock.product;

import com.pharma.stock.common.ApiResponse;
import com.pharma.stock.product.dto.ArticleRequest;
import com.pharma.stock.product.dto.ArticleResponse;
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
@RequestMapping({"/articles", "/products"})
@RequiredArgsConstructor
@Tag(name = "Articles", description = "Endpoints for managing pharmaceutical articles, medicines, references, and stock limits")
public class ArticleController {

    private final ArticleService articleService;

    @GetMapping
    @Operation(summary = "List all articles with optional filters")
    public ResponseEntity<ApiResponse<List<ArticleResponse>>> getAllArticles(
            @RequestParam(required = false) UUID familyId,
            @RequestParam(required = false) UUID subFamilyId,
            @RequestParam(required = false) Boolean activeOnly,
            @RequestParam(required = false) String search) {
        return ResponseEntity.ok(ApiResponse.ok(articleService.getAllArticles(familyId, subFamilyId, activeOnly, search)));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get article by ID")
    public ResponseEntity<ApiResponse<ArticleResponse>> getArticleById(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(articleService.getArticleById(id)));
    }

    @GetMapping("/code/{code}")
    @Operation(summary = "Lookup article by exact barcode, QR code or article code")
    public ResponseEntity<ApiResponse<ArticleResponse>> getArticleByCode(@PathVariable String code) {
        return ResponseEntity.ok(ApiResponse.ok(articleService.getArticleByCode(code)));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'ADJOINT')")
    @Operation(summary = "Register a new pharmaceutical article (Admin/Manager/Adjoint)")
    public ResponseEntity<ApiResponse<ArticleResponse>> createArticle(@Valid @RequestBody ArticleRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Article registered successfully", articleService.createArticle(request)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'MANAGER')")
    @Operation(summary = "Update article details (Admin/Manager)")
    public ResponseEntity<ApiResponse<ArticleResponse>> updateArticle(
            @PathVariable UUID id,
            @Valid @RequestBody ArticleRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Article updated successfully", articleService.updateArticle(id, request)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    @Operation(summary = "Deactivate an article (Admin only)")
    public ResponseEntity<ApiResponse<Void>> deleteArticle(@PathVariable UUID id) {
        articleService.deleteArticle(id);
        return ResponseEntity.ok(ApiResponse.ok("Article deactivated successfully", null));
    }
}

