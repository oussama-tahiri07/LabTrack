package com.pharma.stock.dashboard;

import com.pharma.stock.common.ApiResponse;
import com.pharma.stock.dashboard.dto.DashboardStatsDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.ByteArrayInputStream;
import java.time.LocalDate;

@RestController
@RequestMapping("/dashboard")
@RequiredArgsConstructor
@Tag(name = "Dashboard & Reporting", description = "Stock overview, metrics, KPIs, and inventory report exports")
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping("/stats")
    @Operation(summary = "Get aggregated dashboard KPIs and stock movement statistics")
    public ResponseEntity<ApiResponse<DashboardStatsDto>> getStatistics() {
        return ResponseEntity.ok(ApiResponse.ok(dashboardService.getDashboardStatistics()));
    }

    @GetMapping(value = "/export/csv", produces = "text/csv")
    @Operation(summary = "Export current inventory catalog and stock levels as CSV")
    public ResponseEntity<InputStreamResource> exportCsv() {
        ByteArrayInputStream in = dashboardService.exportInventoryCsv();
        HttpHeaders headers = new HttpHeaders();
        headers.add(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=inventory_report_" + LocalDate.now() + ".csv");

        return ResponseEntity.ok()
                .headers(headers)
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(new InputStreamResource(in));
    }
}

