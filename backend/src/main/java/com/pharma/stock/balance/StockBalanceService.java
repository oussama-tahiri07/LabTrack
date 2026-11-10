package com.pharma.stock.balance;

import com.pharma.stock.balance.dto.StockBalanceDto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class StockBalanceService {

    private final StockBalanceRepository stockBalanceRepository;

    @Transactional(readOnly = true)
    public List<StockBalanceDto> getAllBalances() {
        return stockBalanceRepository.findAll().stream()
                .filter(sb -> sb.getQuantity() != null && sb.getQuantity().compareTo(BigDecimal.ZERO) > 0)
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<StockBalanceDto> getBalancesByArticle(UUID articleId) {
        return stockBalanceRepository.findByBatchArticleId(articleId).stream()
                .filter(sb -> sb.getQuantity() != null && sb.getQuantity().compareTo(BigDecimal.ZERO) > 0)
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<StockBalanceDto> getBalancesByWarehouseRow(UUID warehouseRowId) {
        return stockBalanceRepository.findByWarehouseRowId(warehouseRowId).stream()
                .filter(sb -> sb.getQuantity() != null && sb.getQuantity().compareTo(BigDecimal.ZERO) > 0)
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    public StockBalanceDto mapToDto(StockBalance sb) {
        return StockBalanceDto.builder()
                .id(sb.getId())
                .batchId(sb.getBatch().getId())
                .batchNumber(sb.getBatch().getBatchNumber())
                .expiryDate(sb.getBatch().getExpiryDate())
                .qualityStatus(sb.getBatch().getQualityStatus())
                .articleId(sb.getBatch().getArticle().getId())
                .articleCode(sb.getBatch().getArticle().getArticleCode())
                .articleName(sb.getBatch().getArticle().getName())
                .warehouseRowId(sb.getWarehouseRow().getId())
                .rowCode(sb.getWarehouseRow().getRowCode())
                .rowName(sb.getWarehouseRow().getRowName())
                .warehouseId(sb.getWarehouseRow().getWarehouse() != null ? sb.getWarehouseRow().getWarehouse().getId() : null)
                .warehouseName(sb.getWarehouseRow().getWarehouse() != null ? sb.getWarehouseRow().getWarehouse().getName() : null)
                .quantity(sb.getQuantity())
                .updatedAt(sb.getUpdatedAt())
                .build();
    }
}

