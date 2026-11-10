package com.pharma.stock.product;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ArticleRepository extends JpaRepository<Article, UUID> {
    Optional<Article> findByArticleCode(String articleCode);
    boolean existsByArticleCode(String articleCode);
    List<Article> findByActiveTrue();
    List<Article> findByFamilyId(UUID familyId);
    boolean existsByFamilyId(UUID familyId);

    List<Article> findBySubFamilyId(UUID subFamilyId);
    List<Article> findByFamilyIdAndSubFamilyId(UUID familyId, UUID subFamilyId);
    boolean existsBySubFamilyId(UUID subFamilyId);
    long countBySubFamilyId(UUID subFamilyId);

    @Query("SELECT a FROM Article a WHERE LOWER(a.name) LIKE LOWER(CONCAT('%', :query, '%')) " +
           "OR LOWER(a.articleCode) LIKE LOWER(CONCAT('%', :query, '%')) " +
           "OR LOWER(COALESCE(a.reference, '')) LIKE LOWER(CONCAT('%', :query, '%'))")
    List<Article> search(@Param("query") String query);
}

