package com.pharma.stock.balance;

import com.pharma.stock.balance.dto.StockBalanceDto;
import com.pharma.stock.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping({"/stock-balances", "/balances"})
@RequiredArgsConstructor
@Tag(name = "Stock Balances", description = "Endpoints for multi-location physical inventory balance by batch and warehouse row")
public class StockBalanceController {

    private final StockBalanceService stockBalanceService;

    @GetMapping
    @Operation(summary = "Get all stock balances across all rows and batches")
    public ResponseEntity<ApiResponse<List<StockBalanceDto>>> getAllBalances() {
        return ResponseEntity.ok(ApiResponse.ok(stockBalanceService.getAllBalances()));
    }

    @GetMapping("/article/{articleId}")
    @Operation(summary = "Get stock balances for a specific article across warehouse rows")
    public ResponseEntity<ApiResponse<List<StockBalanceDto>>> getBalancesByArticle(@PathVariable UUID articleId) {
        return ResponseEntity.ok(ApiResponse.ok(stockBalanceService.getBalancesByArticle(articleId)));
    }

    @GetMapping("/row/{rowId}")
    @Operation(summary = "Get stock balances located in a specific warehouse row")
    public ResponseEntity<ApiResponse<List<StockBalanceDto>>> getBalancesByRow(@PathVariable UUID rowId) {
        return ResponseEntity.ok(ApiResponse.ok(stockBalanceService.getBalancesByWarehouseRow(rowId)));
    }
}

