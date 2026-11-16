package com.pharma.stock.product;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface SubFamilyRepository extends JpaRepository<SubFamily, UUID> {
    Optional<SubFamily> findByCode(String code);
    boolean existsByCode(String code);
    boolean existsByFamilyIdAndCodeIgnoreCase(UUID familyId, String code);
    boolean existsByFamilyIdAndCodeIgnoreCaseAndIdNot(UUID familyId, String code, UUID id);

    List<SubFamily> findByActiveTrue();

    List<SubFamily> findByFamilyId(UUID familyId);
    List<SubFamily> findByFamilyIdAndActiveTrue(UUID familyId);
    boolean existsByFamilyId(UUID familyId);
    long countByFamilyId(UUID familyId);
}

