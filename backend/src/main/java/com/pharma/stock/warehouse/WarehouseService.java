package com.pharma.stock.warehouse;

import com.pharma.stock.common.ApiException;
import com.pharma.stock.common.ResourceNotFoundException;
import com.pharma.stock.warehouse.dto.WarehouseDto;
import com.pharma.stock.warehouse.dto.WarehouseRowDto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class WarehouseService {

    private final WarehouseRepository warehouseRepository;
    private final WarehouseRowRepository warehouseRowRepository;

    @Transactional(readOnly = true)
    public List<WarehouseDto> getAllWarehouses(Boolean activeOnly) {
        List<Warehouse> list = (activeOnly != null && activeOnly)
                ? warehouseRepository.findByActiveTrue()
                : warehouseRepository.findAll();

        return list.stream().map(this::mapToDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public WarehouseDto getWarehouseById(UUID id) {
        Warehouse warehouse = warehouseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse / Entrepôt", "id", id));
        return mapToDto(warehouse);
    }

    @Transactional(readOnly = true)
    public List<String> getWarehouseRows(UUID id) {
        Warehouse warehouse = warehouseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse / Entrepôt", "id", id));
        return warehouse.getRows().stream()
                .filter(WarehouseRow::isActive)
                .map(WarehouseRow::getRowName)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<WarehouseRowDto> getWarehouseRowDetails(UUID id) {
        return warehouseRowRepository.findByWarehouseIdAndActiveTrue(id).stream()
                .map(this::mapRowToDto)
                .collect(Collectors.toList());
    }

    public static String generateCodeFromName(String name) {
        if (name == null || name.isBlank()) return "ENTRP";
        String normalized = java.text.Normalizer.normalize(name.trim(), java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");
        String first5 = normalized.length() <= 5 ? normalized : normalized.substring(0, 5);
        return first5.toUpperCase().replace(' ', '-');
    }

    @Transactional
    public WarehouseDto createWarehouse(WarehouseDto dto) {
        String code = dto.getCode();
        if (code == null || code.isBlank()) {
            code = generateCodeFromName(dto.getName());
        } else {
            code = code.trim().toUpperCase().replace(' ', '-');
        }

        if (warehouseRepository.existsByCode(code)) {
            throw new ApiException("Warehouse code already exists: " + code);
        }

        Warehouse warehouse = Warehouse.builder()
                .code(code)
                .name(dto.getName())
                .location(dto.getLocation())
                .description(dto.getDescription())
                .active(dto.getActive() == null || dto.getActive())
                .build();

        if (dto.getRows() != null) {
            for (String rowName : dto.getRows()) {
                if (rowName != null && !rowName.trim().isEmpty()) {
                    String cleanName = rowName.trim();
                    String rowCode = cleanName.replaceAll("\\s+", "-").toUpperCase();
                    WarehouseRow row = WarehouseRow.builder()
                            .rowCode(rowCode)
                            .rowName(cleanName)
                            .active(true)
                            .build();
                    warehouse.addRow(row);
                }
            }
        }

        return mapToDto(warehouseRepository.save(warehouse));
    }

    @Transactional
    public WarehouseDto updateWarehouse(UUID id, WarehouseDto dto) {
        Warehouse warehouse = warehouseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse / Entrepôt", "id", id));

        String code = dto.getCode();
        if (code == null || code.isBlank()) {
            code = generateCodeFromName(dto.getName());
        } else {
            code = code.trim().toUpperCase().replace(' ', '-');
        }

        if (!warehouse.getCode().equalsIgnoreCase(code) && warehouseRepository.existsByCode(code)) {
            throw new ApiException("Warehouse code already exists: " + code);
        }

        warehouse.setCode(code);
        warehouse.setName(dto.getName());
        warehouse.setLocation(dto.getLocation());
        warehouse.setDescription(dto.getDescription());
        if (dto.getActive() != null) {
            warehouse.setActive(dto.getActive());
        }

        if (dto.getRows() != null) {
            // Keep existing rows that match or add new ones
            List<String> newRowNames = dto.getRows().stream()
                    .filter(r -> r != null && !r.trim().isEmpty())
                    .map(String::trim)
                    .collect(Collectors.toList());

            // Remove rows not in new list
            warehouse.getRows().removeIf(r -> !newRowNames.contains(r.getRowName()));

            // Add new rows
            List<String> currentNames = warehouse.getRows().stream()
                    .map(WarehouseRow::getRowName)
                    .collect(Collectors.toList());

            for (String rName : newRowNames) {
                if (!currentNames.contains(rName)) {
                    WarehouseRow row = WarehouseRow.builder()
                            .rowCode(rName.replaceAll("\\s+", "-").toUpperCase())
                            .rowName(rName)
                            .active(true)
                            .build();
                    warehouse.addRow(row);
                }
            }
        }

        return mapToDto(warehouseRepository.save(warehouse));
    }

    @Transactional
    public WarehouseDto updateWarehouseRows(UUID id, List<String> rows) {
        WarehouseDto dto = getWarehouseById(id);
        dto.setRows(rows);
        return updateWarehouse(id, dto);
    }

    @Transactional
    public void deleteWarehouse(UUID id) {
        Warehouse warehouse = warehouseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse / Entrepôt", "id", id));
        warehouse.setActive(false);
        warehouseRepository.save(warehouse);
    }

    public WarehouseDto mapToDto(Warehouse w) {
        List<WarehouseRow> rowList = w.getRows() != null ? w.getRows() : new ArrayList<>();
        List<String> rowNames = rowList.stream().map(WarehouseRow::getRowName).collect(Collectors.toList());
        List<WarehouseRowDto> rowDtos = rowList.stream().map(this::mapRowToDto).collect(Collectors.toList());

        return WarehouseDto.builder()
                .id(w.getId())
                .code(w.getCode())
                .name(w.getName())
                .location(w.getLocation())
                .description(w.getDescription())
                .rows(rowNames)
                .rowDetails(rowDtos)
                .active(w.isActive())
                .createdAt(w.getCreatedAt())
                .updatedAt(w.getUpdatedAt())
                .build();
    }

    public WarehouseRowDto mapRowToDto(WarehouseRow r) {
        return WarehouseRowDto.builder()
                .id(r.getId())
                .warehouseId(r.getWarehouse() != null ? r.getWarehouse().getId() : null)
                .rowCode(r.getRowCode())
                .rowName(r.getRowName())
                .description(r.getDescription())
                .active(r.isActive())
                .build();
    }
}
