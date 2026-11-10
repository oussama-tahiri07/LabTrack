package com.pharma.stock;

import com.pharma.stock.auth.AuthService;
import com.pharma.stock.auth.dto.AuthResponse;
import com.pharma.stock.auth.dto.LoginRequest;
import com.pharma.stock.balance.StockBalance;
import com.pharma.stock.balance.StockBalanceRepository;
import com.pharma.stock.batch.Batch;
import com.pharma.stock.batch.BatchRepository;
import com.pharma.stock.batch.BatchService;
import com.pharma.stock.batch.dto.BatchResponse;
import com.pharma.stock.common.ApiException;
import com.pharma.stock.inventory.InventoryService;
import com.pharma.stock.inventory.dto.StockAlertDto;
import com.pharma.stock.movement.StockMovementService;
import com.pharma.stock.movement.dto.StockEntryItemRequest;
import com.pharma.stock.movement.dto.StockEntryRequest;
import com.pharma.stock.movement.dto.StockExitItemRequest;
import com.pharma.stock.movement.dto.StockExitRequest;
import com.pharma.stock.product.Article;
import com.pharma.stock.product.ArticleRepository;
import com.pharma.stock.supplier.Supplier;
import com.pharma.stock.supplier.SupplierRepository;
import com.pharma.stock.user.User;
import com.pharma.stock.user.UserRepository;
import com.pharma.stock.warehouse.WarehouseRow;
import com.pharma.stock.warehouse.WarehouseRowRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class AuthAndMovementIntegrationTest {

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ArticleRepository articleRepository;

    @Autowired
    private SupplierRepository supplierRepository;

    @Autowired
    private WarehouseRowRepository warehouseRowRepository;

    @Autowired
    private BatchRepository batchRepository;

    @Autowired
    private BatchService batchService;

    @Autowired
    private StockBalanceRepository stockBalanceRepository;

    @Autowired
    private StockMovementService stockMovementService;

    @Autowired
    private InventoryService inventoryService;

    @Autowired
    private com.pharma.stock.approval.ApprovalService approvalService;

    @Autowired
    private com.pharma.stock.approval.ApprovalRequestRepository approvalRequestRepository;

    @Autowired
    private com.pharma.stock.user.UserService userService;

    private User adminUser;

    @BeforeEach
    void setUpSecurity() {
        adminUser = userRepository.findByUsername("admin")
                .orElseThrow(() -> new IllegalStateException("Default admin must be seeded"));

        com.pharma.stock.auth.CustomUserDetails userDetails = com.pharma.stock.auth.CustomUserDetails.build(adminUser);
        UsernamePasswordAuthenticationToken auth =
                new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
        SecurityContextHolder.getContext().setAuthentication(auth);
    }

    @Test
    @DisplayName("Should successfully authenticate and return valid JWT token")
    void testLoginSuccess() {
        AuthResponse response = authService.login(LoginRequest.builder()
                .usernameOrEmail("admin")
                .password("Admin@123456")
                .build());

        assertNotNull(response.getToken());
        assertEquals("admin", response.getUser().getUsername());
        assertEquals(adminUser.getRole(), response.getUser().getRole());
    }

    @Test
    @DisplayName("Should record incoming stock entry, create batch, and update StockBalance")
    void testRecordStockEntry() {
        Article article = articleRepository.findAll().get(0);
        Supplier supplier = supplierRepository.findAll().get(0);
        WarehouseRow row = warehouseRowRepository.findAll().get(0);

        StockEntryRequest request = StockEntryRequest.builder()
                .deliveryNoteNumber("BL-2026-TEST-01")
                .supplierId(supplier.getId())
                .notes("Receiving new test lot into specific warehouse row")
                .items(Collections.singletonList(StockEntryItemRequest.builder()
                        .articleId(article.getId())
                        .batchNumber("LOT-TEST-001")
                        .warehouseRowId(row.getId())
                        .manufacturingDate(LocalDate.now().minusDays(10))
                        .expiryDate(LocalDate.now().plusMonths(24))
                        .quantity(new BigDecimal("50.000"))
                        .unitPrice(new BigDecimal("15.50"))
                        .build()))
                .build();

        var entryResponse = stockMovementService.recordStockEntry(request);
        assertNotNull(entryResponse.getId());
        assertNotNull(entryResponse.getDeliveryNoteNumber());
        assertEquals(1, entryResponse.getItems().size());

        Batch batch = batchRepository.findByArticleIdAndBatchNumber(article.getId(), "LOT-TEST-001")
                .orElseThrow();
        assertEquals("LOT-TEST-001", batch.getBatchNumber());

        StockBalance balance = stockBalanceRepository
                .findByBatchIdAndWarehouseRowId(batch.getId(), row.getId())
                .orElseThrow();
        assertEquals(0, new BigDecimal("50.000").compareTo(balance.getQuantity()));
    }

    @Test
    @DisplayName("Should prevent outgoing stock withdrawals exceeding available quantity")
    void testPreventWithdrawalExceedingStock() {
        Article article = articleRepository.findAll().get(0);
        BigDecimal totalAvailable = stockBalanceRepository.getTotalQuantityByArticleId(article.getId());

        StockExitRequest request = StockExitRequest.builder()
                .reason("DISPENSATION")
                .responsibleEmployeeId(adminUser.getId())
                .notes("Attempting over-withdrawal")
                .items(Collections.singletonList(StockExitItemRequest.builder()
                        .articleId(article.getId())
                        .quantity(totalAvailable.add(new BigDecimal("500.000"))) // Exceeding available stock!
                        .build()))
                .build();

        assertThrows(ApiException.class, () -> stockMovementService.recordStockExit(request));
    }

    @Test
    @DisplayName("Should prioritize batches with nearest expiry using FEFO")
    void testFefoAllocation() {
        Article amoxicillin = articleRepository.findByArticleCode("MED-AMOX-500").orElseThrow();
        List<BatchResponse> fefoBatches = batchService.getAvailableBatchesFefo(amoxicillin.getId());

        assertTrue(fefoBatches.size() >= 2);
        // Earliest expiry should be first
        assertTrue(fefoBatches.get(0).getExpiryDate().isBefore(fefoBatches.get(1).getExpiryDate()));
    }

    @Test
    @DisplayName("Should find article by code and verify its details")
    void testFindArticleByCode() {
        var article = articleRepository.findByArticleCode("MED-AMOX-500").orElseThrow();
        assertEquals("Amoxicilline 500mg Gélules", article.getName());
        assertEquals("REF-AMX-500G", article.getReference());
        assertNotNull(article.getFamily());
        assertEquals("Antibiotiques", article.getFamily().getName());
    }

    @Test
    @DisplayName("Should trigger low stock alert when current stock is below threshold")
    void testLowStockAlert() {
        List<StockAlertDto> alerts = inventoryService.getLowStockAlerts();
        assertFalse(alerts.isEmpty());
        // Ethanol 96% was seeded with 8 units and minStock 15
        assertTrue(alerts.stream().anyMatch(a -> a.getArticleCode().equals("LAB-ETH-96")));
    }

    @Test
    @DisplayName("Adjoint stock exit should be TEMPORARY and require Admin confirmation, voiding restored on reject")
    void testAdjointTemporaryExitWorkflow() {
        User adjoint = userRepository.findByUsername("adjoint1").orElseThrow();
        com.pharma.stock.auth.CustomUserDetails adjointDetails = com.pharma.stock.auth.CustomUserDetails.build(adjoint);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(adjointDetails, null, adjointDetails.getAuthorities()));

        Article parac = articleRepository.findByArticleCode("MED-PARA-1000").orElseThrow();
        BigDecimal initialStock = stockBalanceRepository.getTotalQuantityByArticleId(parac.getId());

        BigDecimal exitQty = new BigDecimal("10.000");

        // Adjoint records stock exit
        var exitResponse = stockMovementService.recordStockExit(StockExitRequest.builder()
                .reason("DISPENSING")
                .responsibleEmployeeId(adjoint.getId())
                .items(Collections.singletonList(StockExitItemRequest.builder()
                        .articleId(parac.getId())
                        .quantity(exitQty)
                        .build()))
                .build());

        // Verify provisional temporary state
        assertTrue(Boolean.TRUE.equals(exitResponse.getIsTemporary()), "Adjoint exit must be temporary");
        assertEquals("PENDING", exitResponse.getStatus());

        // Verify approval request was created
        List<com.pharma.stock.approval.dto.ApprovalRequestResponse> pending = approvalService.getPendingRequests();
        assertFalse(pending.isEmpty());
        var pendingReq = pending.stream()
                .filter(r -> r.getEntityId().equals(exitResponse.getId()))
                .findFirst()
                .orElseThrow();
        assertEquals(com.pharma.stock.approval.ApprovalStatus.PENDING, pendingReq.getStatus());
        assertEquals("adjoint1", pendingReq.getRequestedByUsername());

        // Verify provisional balance deduction
        BigDecimal provisionalStock = stockBalanceRepository.getTotalQuantityByArticleId(parac.getId());
        assertEquals(0, initialStock.subtract(exitQty).compareTo(provisionalStock));

        // Switch security context to Admin
        User admin = userRepository.findByUsername("admin1").orElseThrow();
        com.pharma.stock.auth.CustomUserDetails adminDetails = com.pharma.stock.auth.CustomUserDetails.build(admin);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(adminDetails, null, adminDetails.getAuthorities()));

        // Admin rejects the request -> content becomes VOID and stock is restored!
        approvalService.reject(pendingReq.getId(), com.pharma.stock.approval.dto.ReviewApprovalRequest.builder()
                .notes("Disapproved by Dr. Karim: wrong row specified")
                .build());

        // Stock must be restored completely
        BigDecimal restoredStock = stockBalanceRepository.getTotalQuantityByArticleId(parac.getId());
        assertEquals(0, initialStock.compareTo(restoredStock), "Stock balance must be restored when rejected/voided");
    }

    @Test
    @DisplayName("Should track user online/offline activity and manage shift working hours")
    void testUserActivityAndWorkingHoursShift() {
        User adjoint = userRepository.findByUsername("adjoint2").orElseThrow();

        // 1. Initial heartbeat
        userService.recordHeartbeat(adjoint.getUsername());
        var res = userService.getUserById(adjoint.getId());
        assertTrue(res.isOnline(), "User must be online right after heartbeat");

        // 2. Update working hours shift
        var updated = userService.updateUser(adjoint.getId(), com.pharma.stock.user.dto.UpdateUserRequest.builder()
                .firstName(adjoint.getFirstName())
                .lastName(adjoint.getLastName())
                .email(adjoint.getEmail())
                .role(adjoint.getRole())
                .workStartTime(java.time.LocalTime.of(8, 30))
                .workEndTime(java.time.LocalTime.of(17, 30))
                .workDays("MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY")
                .enforceWorkingHours(true)
                .build());

        assertEquals(java.time.LocalTime.of(8, 30), updated.getWorkStartTime());
        assertEquals(java.time.LocalTime.of(17, 30), updated.getWorkEndTime());
        assertTrue(updated.isEnforceWorkingHours());

        // 3. Explicit logout marks offline
        userService.recordLogout(adjoint.getUsername());
        var afterLogout = userService.getUserById(adjoint.getId());
        assertFalse(afterLogout.isOnline(), "User must be offline after logout");
    }
}
