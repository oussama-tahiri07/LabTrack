package com.pharma.stock.product;

import com.pharma.stock.common.ApiException;
import com.pharma.stock.common.ResourceNotFoundException;
import com.pharma.stock.product.dto.SubFamilyDto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SubFamilyService {

    private final SubFamilyRepository subFamilyRepository;
    private final FamilyRepository familyRepository;
    private final ArticleRepository articleRepository;

    @Transactional(readOnly = true)
    public List<SubFamilyDto> getAllSubFamilies(UUID familyId, Boolean activeOnly) {
        List<SubFamily> list;
        if (familyId != null && Boolean.TRUE.equals(activeOnly)) {
            list = subFamilyRepository.findByFamilyIdAndActiveTrue(familyId);
        } else if (familyId != null) {
            list = subFamilyRepository.findByFamilyId(familyId);
        } else if (Boolean.TRUE.equals(activeOnly)) {
            list = subFamilyRepository.findByActiveTrue();
        } else {
            list = subFamilyRepository.findAll();
        }

        return list.stream().map(this::mapToDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public SubFamilyDto getSubFamilyById(UUID id) {
        SubFamily subFamily = subFamilyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sous-famille de produits", "id", id));
        return mapToDto(subFamily);
    }

    public static String generateCodeFromName(String name) {
        if (name == null || name.isBlank()) return "SFAML";
        String normalized = java.text.Normalizer.normalize(name.trim(), java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");
        String first5 = normalized.length() <= 5 ? normalized : normalized.substring(0, 5);
        return first5.toUpperCase().replace(' ', '-');
    }

    @Transactional
    public SubFamilyDto createSubFamily(SubFamilyDto dto) {
        Family family = familyRepository.findById(dto.getFamilyId())
                .orElseThrow(() -> new ResourceNotFoundException("Famille de produits", "id", dto.getFamilyId()));

        String code = dto.getCode();
        if (code == null || code.isBlank()) {
            code = generateCodeFromName(dto.getName());
        } else {
            code = code.trim().toUpperCase().replace(' ', '-');
        }

        if (subFamilyRepository.existsByFamilyIdAndCodeIgnoreCase(family.getId(), code)) {
            throw new ApiException("Le code sous-famille '" + code + "' existe déjà dans la famille '" + family.getName() + "'.");
        }

        SubFamily subFamily = SubFamily.builder()
                .code(code)
                .name(dto.getName().trim())
                .description(dto.getDescription())
                .family(family)
                .active(dto.getActive() == null || dto.getActive())
                .build();

        return mapToDto(subFamilyRepository.save(subFamily));
    }

    @Transactional
    public SubFamilyDto updateSubFamily(UUID id, SubFamilyDto dto) {
        SubFamily subFamily = subFamilyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sous-famille de produits", "id", id));

        Family family = subFamily.getFamily();
        if (dto.getFamilyId() != null && !dto.getFamilyId().equals(family.getId())) {
            family = familyRepository.findById(dto.getFamilyId())
                    .orElseThrow(() -> new ResourceNotFoundException("Famille de produits", "id", dto.getFamilyId()));
            subFamily.setFamily(family);
        }

        String code = dto.getCode();
        if (code == null || code.isBlank()) {
            code = generateCodeFromName(dto.getName());
        } else {
            code = code.trim().toUpperCase().replace(' ', '-');
        }

        if (subFamilyRepository.existsByFamilyIdAndCodeIgnoreCaseAndIdNot(family.getId(), code, id)) {
            throw new ApiException("Le code sous-famille '" + code + "' existe déjà dans la famille '" + family.getName() + "'.");
        }

        subFamily.setCode(code);
        subFamily.setName(dto.getName().trim());
        subFamily.setDescription(dto.getDescription());
        if (dto.getActive() != null) {
            subFamily.setActive(dto.getActive());
        }

        return mapToDto(subFamilyRepository.save(subFamily));
    }

    @Transactional
    public void deleteSubFamily(UUID id) {
        SubFamily subFamily = subFamilyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sous-famille de produits", "id", id));

        if (articleRepository.existsBySubFamilyId(id)) {
            throw new ApiException("Impossible de supprimer la sous-famille '" + subFamily.getName() +
                    "' car des articles pharmaceutiques y sont actuellement rattachés. Veuillez d'abord supprimer ou réaffecter ces articles.");
        }

        subFamilyRepository.delete(subFamily);
    }

    public SubFamilyDto mapToDto(SubFamily sf) {
        long articleCount = articleRepository.countBySubFamilyId(sf.getId());
        return SubFamilyDto.builder()
                .id(sf.getId())
                .code(sf.getCode())
                .name(sf.getName())
                .description(sf.getDescription())
                .familyId(sf.getFamily() != null ? sf.getFamily().getId() : null)
                .familyName(sf.getFamily() != null ? sf.getFamily().getName() : null)
                .familyCode(sf.getFamily() != null ? sf.getFamily().getCode() : null)
                .active(sf.isActive())
                .articleCount(articleCount)
                .createdAt(sf.getCreatedAt())
                .updatedAt(sf.getUpdatedAt())
                .build();
    }
}

