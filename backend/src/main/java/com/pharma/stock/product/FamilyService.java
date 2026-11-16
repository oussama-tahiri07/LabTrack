package com.pharma.stock.product;

import com.pharma.stock.common.ApiException;
import com.pharma.stock.common.ResourceNotFoundException;
import com.pharma.stock.product.dto.FamilyDto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class FamilyService {

    private final FamilyRepository familyRepository;
    private final SubFamilyRepository subFamilyRepository;
    private final ArticleRepository articleRepository;

    @Transactional(readOnly = true)
    public List<FamilyDto> getAllFamilies(Boolean activeOnly) {
        List<Family> list = (activeOnly != null && activeOnly)
                ? familyRepository.findByActiveTrue()
                : familyRepository.findAll();

        return list.stream().map(this::mapToDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public FamilyDto getFamilyById(UUID id) {
        Family family = familyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product Family", "id", id));
        return mapToDto(family);
    }

    public static String generateCodeFromName(String name) {
        if (name == null || name.isBlank()) return "FAMIL";
        String normalized = java.text.Normalizer.normalize(name.trim(), java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");
        String first5 = normalized.length() <= 5 ? normalized : normalized.substring(0, 5);
        return first5.toUpperCase().replace(' ', '-');
    }

    @Transactional
    public FamilyDto createFamily(FamilyDto dto) {
        String code = dto.getCode();
        if (code == null || code.isBlank()) {
            code = generateCodeFromName(dto.getName());
        } else {
            code = code.trim().toUpperCase().replace(' ', '-');
        }

        if (familyRepository.existsByCode(code)) {
            throw new ApiException("Family code already exists: " + code);
        }

        Family family = Family.builder()
                .code(code)
                .name(dto.getName())
                .description(dto.getDescription())
                .active(dto.getActive() == null || dto.getActive())
                .build();

        return mapToDto(familyRepository.save(family));
    }

    @Transactional
    public FamilyDto updateFamily(UUID id, FamilyDto dto) {
        Family family = familyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product Family", "id", id));

        String code = dto.getCode();
        if (code == null || code.isBlank()) {
            code = generateCodeFromName(dto.getName());
        } else {
            code = code.trim().toUpperCase().replace(' ', '-');
        }

        if (!family.getCode().equalsIgnoreCase(code) && familyRepository.existsByCode(code)) {
            throw new ApiException("Family code already exists: " + code);
        }

        family.setCode(code);
        family.setName(dto.getName());
        family.setDescription(dto.getDescription());
        if (dto.getActive() != null) {
            family.setActive(dto.getActive());
        }

        return mapToDto(familyRepository.save(family));
    }

    @Transactional
    public void deleteFamily(UUID id) {
        Family family = familyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product Family", "id", id));

        if (articleRepository.existsByFamilyId(id)) {
            throw new ApiException("Impossible de supprimer la famille '" + family.getName() + "' car des articles pharmaceutiques y sont actuellement rattachés. Veuillez d'abord supprimer ou réaffecter ces articles.");
        }

        List<SubFamily> subFamilies = subFamilyRepository.findByFamilyId(id);
        for (SubFamily sf : subFamilies) {
            if (articleRepository.existsBySubFamilyId(sf.getId())) {
                throw new ApiException("Impossible de supprimer la famille '" + family.getName() + "' car des articles pharmaceutiques sont rattachés à sa sous-famille '" + sf.getName() + "'.");
            }
        }

        subFamilyRepository.deleteAll(subFamilies);
        familyRepository.delete(family);
    }

    public FamilyDto mapToDto(Family f) {
        return FamilyDto.builder()
                .id(f.getId())
                .code(f.getCode())
                .name(f.getName())
                .description(f.getDescription())
                .active(f.isActive())
                .createdAt(f.getCreatedAt())
                .updatedAt(f.getUpdatedAt())
                .build();
    }
}

