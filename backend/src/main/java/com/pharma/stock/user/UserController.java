package com.pharma.stock.user;

import com.pharma.stock.auth.dto.UserSummaryDto;
import com.pharma.stock.common.ApiResponse;
import com.pharma.stock.user.dto.ChangePasswordRequest;
import com.pharma.stock.user.dto.CreateUserRequest;
import com.pharma.stock.user.dto.UpdateProfileRequest;
import com.pharma.stock.user.dto.UpdateUserRequest;
import com.pharma.stock.user.dto.UserResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/users")
@RequiredArgsConstructor
@Tag(name = "User Management", description = "Administration of users, activity tracking, shifts, and working hours")
public class UserController {

    private final UserService userService;

    @PostMapping("/heartbeat")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Keep-alive ping to update user's online activity timestamp")
    public ResponseEntity<ApiResponse<Void>> heartbeat(Authentication authentication) {
        if (authentication != null) {
            userService.recordHeartbeat(authentication.getName());
        }
        return ResponseEntity.ok(ApiResponse.ok("Heartbeat recorded", null));
    }

    @PostMapping("/logout")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Signal user logout to mark as offline immediately")
    public ResponseEntity<ApiResponse<Void>> logout(Authentication authentication) {
        if (authentication != null) {
            userService.recordLogout(authentication.getName());
        }
        return ResponseEntity.ok(ApiResponse.ok("Logout recorded", null));
    }

    @GetMapping("/profile")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get current authenticated user's profile")
    public ResponseEntity<ApiResponse<UserSummaryDto>> getProfile(Authentication authentication) {
        return ResponseEntity.ok(ApiResponse.ok(userService.getProfile(authentication.getName())));
    }

    @PutMapping("/profile")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Update current user's profile (name, email)")
    public ResponseEntity<ApiResponse<UserSummaryDto>> updateProfile(
            Authentication authentication,
            @Valid @RequestBody UpdateProfileRequest request) {
        UserSummaryDto updated = userService.updateProfile(authentication.getName(), request);
        return ResponseEntity.ok(ApiResponse.ok("Profil mis à jour avec succès", updated));
    }

    @PostMapping("/change-password")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Change current user's password")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            Authentication authentication,
            @Valid @RequestBody ChangePasswordRequest request) {
        userService.changePassword(authentication.getName(), request);
        return ResponseEntity.ok(ApiResponse.ok("Mot de passe modifié avec succès", null));
    }

    @GetMapping("/collaborators")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN', 'ADJOINT', 'MANAGER', 'EMPLOYEE')")
    @Operation(summary = "List active collaborators for dropdowns in stock movements")
    public ResponseEntity<ApiResponse<List<UserSummaryDto>>> getActiveCollaborators() {
        return ResponseEntity.ok(ApiResponse.ok(userService.getActiveCollaborators()));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    @Operation(summary = "List all users with online status and shifts")
    public ResponseEntity<ApiResponse<List<UserResponse>>> getAllUsers() {
        return ResponseEntity.ok(ApiResponse.ok(userService.getAllUsers()));
    }

    @PostMapping
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Operation(summary = "Create a new user account (Super Admin only)")
    public ResponseEntity<ApiResponse<UserResponse>> createUser(@Valid @RequestBody CreateUserRequest request) {
        UserResponse created = userService.createUser(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Utilisateur créé avec succès", created));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @Operation(summary = "Delete user account (Super Admin only)")
    public ResponseEntity<ApiResponse<Void>> deleteUser(@PathVariable UUID id) {
        userService.deleteUser(id);
        return ResponseEntity.ok(ApiResponse.ok("Utilisateur supprimé avec succès", null));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    @Operation(summary = "Get user by ID")
    public ResponseEntity<ApiResponse<UserResponse>> getUserById(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(userService.getUserById(id)));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    @Operation(summary = "Update user details, role, and working hours shift")
    public ResponseEntity<ApiResponse<UserResponse>> updateUser(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateUserRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("User updated successfully", userService.updateUser(id, request)));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'ADMIN')")
    @Operation(summary = "Enable or disable a user account")
    public ResponseEntity<ApiResponse<Void>> toggleStatus(
            @PathVariable UUID id,
            @RequestParam boolean active) {
        userService.toggleUserStatus(id, active);
        return ResponseEntity.ok(ApiResponse.ok(active ? "User activated" : "User deactivated", null));
    }
}

