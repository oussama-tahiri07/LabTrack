package com.pharma.stock.supplier;

import com.pharma.stock.common.ApiException;
import com.pharma.stock.common.ResourceNotFoundException;
import com.pharma.stock.movement.StockEntryRepository;
import com.pharma.stock.supplier.dto.SupplierDto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SupplierService {

    private final SupplierRepository supplierRepository;
    private final StockEntryRepository stockEntryRepository;

    @Transactional(readOnly = true)
    public List<SupplierDto> getAllSuppliers(Boolean activeOnly, String search) {
        List<Supplier> suppliers;
        if (search != null && !search.isBlank()) {
            suppliers = supplierRepository.search(search);
        } else if (activeOnly != null && activeOnly) {
            suppliers = supplierRepository.findByActiveTrue();
        } else {
            suppliers = supplierRepository.findAll();
        }

        return suppliers.stream().map(this::mapToDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public SupplierDto getSupplierById(UUID id) {
        Supplier supplier = supplierRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Supplier", "id", id));
        return mapToDto(supplier);
    }

    public static String generateCodeFromName(String name) {
        if (name == null || name.isBlank()) return "FOURN";
        String normalized = java.text.Normalizer.normalize(name.trim(), java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");
        String first5 = normalized.length() <= 5 ? normalized : normalized.substring(0, 5);
        return first5.toUpperCase().replace(' ', '-');
    }

    @Transactional
    public SupplierDto createSupplier(SupplierDto dto) {
        String code = dto.getCode();
        if (code == null || code.isBlank()) {
            code = generateCodeFromName(dto.getName());
        } else {
            code = code.trim().toUpperCase().replace(' ', '-');
        }

        if (supplierRepository.existsByCode(code)) {
            throw new ApiException("Supplier code already exists: " + code);
        }

        Supplier supplier = Supplier.builder()
                .code(code)
                .name(dto.getName())
                .contactPerson(dto.getContactPerson())
                .email(dto.getEmail())
                .phone(dto.getPhone())
                .address(dto.getAddress())
                .taxNumber(dto.getTaxNumber())
                .active(dto.getActive() == null || dto.getActive())
                .build();

        return mapToDto(supplierRepository.save(supplier));
    }

    @Transactional
    public SupplierDto updateSupplier(UUID id, SupplierDto dto) {
        Supplier supplier = supplierRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Supplier", "id", id));

        String code = dto.getCode();
        if (code == null || code.isBlank()) {
            code = generateCodeFromName(dto.getName());
        } else {
            code = code.trim().toUpperCase().replace(' ', '-');
        }

        if (!supplier.getCode().equalsIgnoreCase(code) && supplierRepository.existsByCode(code)) {
            throw new ApiException("Supplier code already exists: " + code);
        }

        supplier.setCode(code);
        supplier.setName(dto.getName());
        supplier.setContactPerson(dto.getContactPerson());
        supplier.setEmail(dto.getEmail());
        supplier.setPhone(dto.getPhone());
        supplier.setAddress(dto.getAddress());
        supplier.setTaxNumber(dto.getTaxNumber());
        if (dto.getActive() != null) {
            supplier.setActive(dto.getActive());
        }

        return mapToDto(supplierRepository.save(supplier));
    }

    @Transactional
    public void deleteSupplier(UUID id) {
        Supplier supplier = supplierRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Supplier", "id", id));

        // Detach existing BLs (stock entries) so that they are NOT deleted and the supplier reference is safely unlinked
        // while permanently preserving the supplier's name and code snapshots on the historical records
        stockEntryRepository.detachSupplierFromEntries(id, supplier.getName(), supplier.getCode());

        supplierRepository.delete(supplier);
    }

    public SupplierDto mapToDto(Supplier s) {
        return SupplierDto.builder()
                .id(s.getId())
                .code(s.getCode())
                .name(s.getName())
                .contactPerson(s.getContactPerson())
                .email(s.getEmail())
                .phone(s.getPhone())
                .address(s.getAddress())
                .taxNumber(s.getTaxNumber())
                .active(s.isActive())
                .createdAt(s.getCreatedAt())
                .updatedAt(s.getUpdatedAt())
                .build();
    }
}

