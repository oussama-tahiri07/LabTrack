package com.pharma.stock.product;

import com.pharma.stock.balance.StockBalanceRepository;
import com.pharma.stock.common.ApiException;
import com.pharma.stock.common.ResourceNotFoundException;
import com.pharma.stock.product.dto.ArticleRequest;
import com.pharma.stock.product.dto.ArticleResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ArticleService {

    private final ArticleRepository articleRepository;
    private final FamilyRepository familyRepository;
    private final SubFamilyRepository subFamilyRepository;
    private final StockBalanceRepository stockBalanceRepository;

    @Transactional(readOnly = true)
    public List<ArticleResponse> getAllArticles(UUID familyId, UUID subFamilyId, Boolean activeOnly, String search) {
        List<Article> articles;

        if (search != null && !search.isBlank()) {
            articles = articleRepository.search(search);
        } else if (subFamilyId != null) {
            articles = articleRepository.findBySubFamilyId(subFamilyId);
        } else if (familyId != null) {
            articles = articleRepository.findByFamilyId(familyId);
        } else if (activeOnly != null && activeOnly) {
            articles = articleRepository.findByActiveTrue();
        } else {
            articles = articleRepository.findAll();
        }

        return articles.stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public ArticleResponse getArticleById(UUID id) {
        Article article = articleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Article", "id", id));
        return mapToResponse(article);
    }

    @Transactional(readOnly = true)
    public ArticleResponse getArticleByCode(String code) {
        Article article = articleRepository.findByArticleCode(code.trim().toUpperCase())
                .orElseThrow(() -> new ResourceNotFoundException("Article", "code / barcode", code));
        return mapToResponse(article);
    }

    @Transactional
    public ArticleResponse createArticle(ArticleRequest request) {
        String code = request.resolveArticleCode();
        if (code == null || code.isBlank()) {
            throw new ApiException("Article code is required");
        }
        code = code.toUpperCase().trim();

        if (articleRepository.existsByArticleCode(code)) {
            throw new ApiException("Article code already exists: " + code);
        }

        SubFamily subFamily = null;
        Family family = null;

        if (request.getSubFamilyId() != null) {
            subFamily = subFamilyRepository.findById(request.getSubFamilyId())
                    .orElseThrow(() -> new ResourceNotFoundException("Sous-famille", "id", request.getSubFamilyId()));
            family = subFamily.getFamily();
        } else if (request.getFamilyId() != null) {
            family = familyRepository.findById(request.getFamilyId())
                    .orElseThrow(() -> new ResourceNotFoundException("Family", "id", request.getFamilyId()));
            List<SubFamily> subs = subFamilyRepository.findByFamilyIdAndActiveTrue(family.getId());
            if (!subs.isEmpty()) {
                subFamily = subs.get(0);
            }
        }

        Article article = Article.builder()
                .articleCode(code)
                .name(request.getName().trim())
                .reference(request.getReference() != null ? request.getReference().trim() : null)
                .family(family)
                .subFamily(subFamily)
                .unitOfMeasure(request.getUnitOfMeasure() != null ? request.getUnitOfMeasure() : UnitOfMeasure.BOX)
                .unitPrice(request.getUnitPrice() != null ? request.getUnitPrice() : BigDecimal.ZERO)
                .minStock(request.getMinStock() != null ? request.getMinStock() : BigDecimal.ZERO)
                .maxStock(request.getMaxStock() != null ? request.getMaxStock() : BigDecimal.ZERO)
                .description(request.getDescription())
                .active(request.getActive() == null || request.getActive())
                .perishable(request.getPerishable() == null || request.getPerishable())
                .defaultPickingStrategy(request.getDefaultPickingStrategy() != null ? request.getDefaultPickingStrategy() :
                        (Boolean.FALSE.equals(request.getPerishable()) ? com.pharma.stock.movement.PickingStrategy.FIFO : com.pharma.stock.movement.PickingStrategy.FEFO))
                .build();

        return mapToResponse(articleRepository.save(article));
    }

    @Transactional
    public ArticleResponse updateArticle(UUID id, ArticleRequest request) {
        Article article = articleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Article", "id", id));

        String code = request.resolveArticleCode();
        if (code != null && !code.isBlank()) {
            code = code.toUpperCase().trim();
            if (!article.getArticleCode().equalsIgnoreCase(code) && articleRepository.existsByArticleCode(code)) {
                throw new ApiException("Article code already exists: " + code);
            }
            article.setArticleCode(code);
        }

        if (request.getName() != null) {
            article.setName(request.getName().trim());
        }
        if (request.getReference() != null) {
            article.setReference(request.getReference().trim());
        }

        if (request.getSubFamilyId() != null) {
            SubFamily subFamily = subFamilyRepository.findById(request.getSubFamilyId())
                    .orElseThrow(() -> new ResourceNotFoundException("Sous-famille", "id", request.getSubFamilyId()));
            article.setSubFamily(subFamily);
            article.setFamily(subFamily.getFamily());
        } else if (request.getFamilyId() != null) {
            Family family = familyRepository.findById(request.getFamilyId())
                    .orElseThrow(() -> new ResourceNotFoundException("Family", "id", request.getFamilyId()));
            article.setFamily(family);
            if (article.getSubFamily() != null && !article.getSubFamily().getFamily().getId().equals(family.getId())) {
                List<SubFamily> subs = subFamilyRepository.findByFamilyIdAndActiveTrue(family.getId());
                article.setSubFamily(!subs.isEmpty() ? subs.get(0) : null);
            }
        }

        if (request.getUnitOfMeasure() != null) {
            article.setUnitOfMeasure(request.getUnitOfMeasure());
        }
        if (request.getUnitPrice() != null) {
            article.setUnitPrice(request.getUnitPrice());
        }
        if (request.getMinStock() != null) {
            article.setMinStock(request.getMinStock());
        }
        if (request.getMaxStock() != null) {
            article.setMaxStock(request.getMaxStock());
        }
        if (request.getDescription() != null) {
            article.setDescription(request.getDescription());
        }
        if (request.getActive() != null) {
            article.setActive(request.getActive());
        }
        if (request.getPerishable() != null) {
            article.setPerishable(request.getPerishable());
        }
        if (request.getDefaultPickingStrategy() != null) {
            article.setDefaultPickingStrategy(request.getDefaultPickingStrategy());
        } else if (Boolean.FALSE.equals(request.getPerishable())) {
            article.setDefaultPickingStrategy(com.pharma.stock.movement.PickingStrategy.FIFO);
        }

        return mapToResponse(articleRepository.save(article));
    }

    @Transactional
    public void deleteArticle(UUID id) {
        Article article = articleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Article", "id", id));
        article.setActive(false);
        articleRepository.save(article);
    }

    public ArticleResponse mapToResponse(Article a) {
        BigDecimal currentStock = stockBalanceRepository.getTotalQuantityByArticleId(a.getId());
        if (currentStock == null) currentStock = BigDecimal.ZERO;

        boolean isLowStock = a.getMinStock() != null &&
                a.getMinStock().compareTo(BigDecimal.ZERO) > 0 &&
                currentStock.compareTo(a.getMinStock()) < 0;

        boolean isOverStock = a.getMaxStock() != null &&
                a.getMaxStock().compareTo(BigDecimal.ZERO) > 0 &&
                currentStock.compareTo(a.getMaxStock()) > 0;

        Family f = a.getFamily();
        if (f == null && a.getSubFamily() != null) {
            f = a.getSubFamily().getFamily();
        }

        return ArticleResponse.builder()
                .id(a.getId())
                .articleCode(a.getArticleCode())
                .code(a.getArticleCode())
                .name(a.getName())
                .reference(a.getReference())
                .familyId(f != null ? f.getId() : null)
                .familyName(f != null ? f.getName() : null)
                .familyCode(f != null ? f.getCode() : null)
                .subFamilyId(a.getSubFamily() != null ? a.getSubFamily().getId() : null)
                .subFamilyName(a.getSubFamily() != null ? a.getSubFamily().getName() : null)
                .subFamilyCode(a.getSubFamily() != null ? a.getSubFamily().getCode() : null)
                .unitOfMeasure(a.getUnitOfMeasure())
                .unitPrice(a.getUnitPrice())
                .minStock(a.getMinStock())
                .maxStock(a.getMaxStock())
                .description(a.getDescription())
                .active(a.isActive())
                .perishable(a.isPerishable())
                .defaultPickingStrategy(a.getDefaultPickingStrategy() != null ? a.getDefaultPickingStrategy().name() : "FEFO")
                .currentStock(currentStock)
                .isLowStock(isLowStock)
                .isOverStock(isOverStock)
                .createdAt(a.getCreatedAt())
                .updatedAt(a.getUpdatedAt())
                .build();
    }
}
