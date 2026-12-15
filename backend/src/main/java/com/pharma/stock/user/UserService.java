package com.pharma.stock.user;

import com.pharma.stock.approval.ApprovalRequestRepository;
import com.pharma.stock.auth.CustomUserDetails;
import com.pharma.stock.auth.dto.UserSummaryDto;
import com.pharma.stock.common.ApiException;
import com.pharma.stock.common.ResourceNotFoundException;
import com.pharma.stock.movement.StockEntryRepository;
import com.pharma.stock.movement.StockExitRepository;
import com.pharma.stock.user.dto.ChangePasswordRequest;
import com.pharma.stock.user.dto.CreateUserRequest;
import com.pharma.stock.user.dto.UpdateProfileRequest;
import com.pharma.stock.user.dto.UpdateUserRequest;
import com.pharma.stock.user.dto.UserResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final StockEntryRepository stockEntryRepository;
    private final StockExitRepository stockExitRepository;
    private final ApprovalRequestRepository approvalRequestRepository;

    public User getCurrentAuthenticatedUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof CustomUserDetails userDetails) {
            return userRepository.findById(userDetails.getId())
                    .orElseThrow(() -> new ApiException("Utilisateur non trouvé"));
        } else if (auth != null && auth.getName() != null) {
            return userRepository.findByUsernameOrEmail(auth.getName(), auth.getName())
                    .orElseThrow(() -> new ApiException("Utilisateur non trouvé"));
        }
        throw new ApiException("Authentification requise");
    }

    @Transactional(readOnly = true)
    public UserSummaryDto getProfile(String username) {
        User user = userRepository.findByUsernameOrEmail(username, username)
                .orElseThrow(() -> new ResourceNotFoundException("User", "username", username));
        return mapToSummary(user);
    }

    @Transactional
    public UserSummaryDto updateProfile(String username, UpdateProfileRequest request) {
        User user = userRepository.findByUsernameOrEmail(username, username)
                .orElseThrow(() -> new ResourceNotFoundException("User", "username", username));

        if (!user.getEmail().equalsIgnoreCase(request.getEmail().trim())
                && userRepository.existsByEmail(request.getEmail().trim())) {
            throw new ApiException("Cette adresse email est déjà utilisée par un autre compte.");
        }

        user.setFirstName(request.getFirstName().trim());
        user.setLastName(request.getLastName().trim());
        user.setEmail(request.getEmail().trim());

        return mapToSummary(userRepository.save(user));
    }

    @Transactional
    public void changePassword(String username, ChangePasswordRequest request) {
        User user = userRepository.findByUsernameOrEmail(username, username)
                .orElseThrow(() -> new ResourceNotFoundException("User", "username", username));

        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            throw new ApiException("Le mot de passe actuel saisi est incorrect.");
        }

        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
    }

    @Transactional(readOnly = true)
    public List<UserSummaryDto> getActiveCollaborators() {
        return userRepository.findAll().stream()
                .filter(User::isActive)
                .map(this::mapToSummary)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<UserResponse> getAllUsers() {
        return userRepository.findAll().stream()
                .filter(u -> u.getRole() != Role.ROLE_SUPER_ADMIN)
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public UserResponse getUserById(UUID id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", id));
        return mapToResponse(user);
    }

    @Transactional
    public UserResponse createUser(CreateUserRequest request) {
        User current = getCurrentAuthenticatedUser();
        if (current.getRole() != Role.ROLE_SUPER_ADMIN) {
            throw new ApiException("Seul le Super Administrateur a le privilège de créer de nouveaux utilisateurs.");
        }

        if (request.getRole() == Role.ROLE_SUPER_ADMIN) {
            throw new ApiException("Le rôle Super Administrateur est unique et ne peut pas être attribué.");
        }

        if (userRepository.existsByUsername(request.getUsername().trim())) {
            throw new ApiException("Le nom d'utilisateur est déjà utilisé.");
        }

        if (userRepository.existsByEmail(request.getEmail().trim())) {
            throw new ApiException("L'adresse email est déjà associée à un compte.");
        }

        User user = User.builder()
                .username(request.getUsername().trim())
                .email(request.getEmail().trim())
                .password(passwordEncoder.encode(request.getPassword()))
                .firstName(request.getFirstName().trim())
                .lastName(request.getLastName().trim())
                .role(request.getRole())
                .active(true)
                .workStartTime(request.getWorkStartTime() != null ? request.getWorkStartTime() : LocalTime.of(8, 0))
                .workEndTime(request.getWorkEndTime() != null ? request.getWorkEndTime() : LocalTime.of(18, 0))
                .workDays(request.getWorkDays() != null ? request.getWorkDays() : "MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY")
                .enforceWorkingHours(Boolean.TRUE.equals(request.getEnforceWorkingHours()))
                .build();

        return mapToResponse(userRepository.save(user));
    }

    @Transactional
    public void deleteUser(UUID id) {
        User current = getCurrentAuthenticatedUser();
        if (current.getRole() != Role.ROLE_SUPER_ADMIN) {
            throw new ApiException("Seul le Super Administrateur a le droit de supprimer des utilisateurs.");
        }

        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", id));

        if (user.getRole() == Role.ROLE_SUPER_ADMIN) {
            throw new ApiException("Le compte Super Administrateur ne peut pas être supprimé.");
        }

        // Vérifier si l'utilisateur possède des mouvements ou approbations enregistrés
        boolean hasEntries = stockEntryRepository.existsByCreatedById(id);
        boolean hasExits = stockExitRepository.existsByCreatedById(id);
        boolean hasApprovals = approvalRequestRepository.existsByRequestedById(id) || approvalRequestRepository.existsByReviewedById(id);

        if (hasEntries || hasExits || hasApprovals) {
            user.setActive(false);
            userRepository.save(user);
            throw new ApiException("Cet utilisateur a des mouvements ou approbations enregistrés dans le registre réglementaire. Il ne peut pas être supprimé pour préserver la traçabilité légale, mais son compte a été désactivé.");
        }

        userRepository.delete(user);
    }

    @Transactional
    public UserResponse updateUser(UUID id, UpdateUserRequest request) {
        User current = getCurrentAuthenticatedUser();
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", id));

        if (user.getRole() == Role.ROLE_SUPER_ADMIN) {
            throw new ApiException("Le compte Super Administrateur est protégé et ne peut pas être modifié via cette interface.");
        }

        if (request.getRole() == Role.ROLE_SUPER_ADMIN) {
            throw new ApiException("Le rôle Super Administrateur est strictement unique et réservé au titulaire principal.");
        }

        // Règle : Le rôle Admin n'a pas le droit d'éditer les autres utilisateurs qui ont le même rôle que lui (ADMIN / SUPER_ADMIN)
        if (current.getRole() == Role.ROLE_ADMIN) {
            if (user.getRole() == Role.ROLE_ADMIN || user.getRole() == Role.ROLE_SUPER_ADMIN || user.getRole() == Role.ROLE_MANAGER) {
                throw new ApiException("En tant qu'Administrateur, vous n'avez pas l'autorisation de modifier un autre utilisateur ayant le même rôle que vous.");
            }
            if (request.getRole() != Role.ROLE_ADJOINT && request.getRole() != Role.ROLE_EMPLOYEE) {
                throw new ApiException("En tant qu'Administrateur, vous ne pouvez attribuer que le rôle Adjoint.");
            }
        }

        if (!user.getEmail().equalsIgnoreCase(request.getEmail()) && userRepository.existsByEmail(request.getEmail())) {
            throw new ApiException("Email is already taken by another user");
        }

        user.setFirstName(request.getFirstName());
        user.setLastName(request.getLastName());
        user.setEmail(request.getEmail());
        user.setRole(request.getRole());
        if (request.getActive() != null) {
            user.setActive(request.getActive());
        }
        if (request.getWorkStartTime() != null) {
            user.setWorkStartTime(request.getWorkStartTime());
        }
        if (request.getWorkEndTime() != null) {
            user.setWorkEndTime(request.getWorkEndTime());
        }
        if (request.getWorkDays() != null) {
            user.setWorkDays(request.getWorkDays());
        }
        if (request.getEnforceWorkingHours() != null) {
            user.setEnforceWorkingHours(request.getEnforceWorkingHours());
        }

        return mapToResponse(userRepository.save(user));
    }

    @Transactional
    public void recordHeartbeat(String username) {
        userRepository.findByUsernameOrEmail(username, username).ifPresent(user -> {
            user.setLoggedOut(false);
            user.setLastActiveAt(java.time.LocalDateTime.now());
            userRepository.save(user);
        });
    }

    @Transactional
    public void recordLogout(String username) {
        userRepository.findByUsernameOrEmail(username, username).ifPresent(user -> {
            user.setLoggedOut(true);
            user.setLastActiveAt(java.time.LocalDateTime.now());
            userRepository.save(user);
        });
    }

    @Transactional
    public void toggleUserStatus(UUID id, boolean active) {
        User current = getCurrentAuthenticatedUser();
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", id));
        if (user.getRole() == Role.ROLE_SUPER_ADMIN) {
            throw new ApiException("Le compte Super Administrateur ne peut pas être désactivé.");
        }

        // Règle : Le rôle Admin n'a le droit de désactiver que les adjoints
        if (current.getRole() == Role.ROLE_ADMIN) {
            if (user.getRole() == Role.ROLE_ADMIN || user.getRole() == Role.ROLE_SUPER_ADMIN || user.getRole() == Role.ROLE_MANAGER) {
                throw new ApiException("En tant qu'Administrateur, vous n'avez pas l'autorisation de désactiver ou activer un autre Administrateur.");
            }
        }

        user.setActive(active);
        userRepository.save(user);
    }

    public UserResponse mapToResponse(User user) {
        return UserResponse.builder()
                .id(user.getId())
                .username(user.getUsername())
                .email(user.getEmail())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .fullName(user.getFullName())
                .role(user.getRole())
                .active(user.isActive())
                .createdAt(user.getCreatedAt())
                .updatedAt(user.getUpdatedAt())
                .lastActiveAt(user.getLastActiveAt() != null
                        ? user.getLastActiveAt().atZone(java.time.ZoneId.systemDefault()).toOffsetDateTime()
                        : null)
                .online(user.isOnline())
                .workStartTime(user.getWorkStartTime())
                .workEndTime(user.getWorkEndTime())
                .workDays(user.getWorkDays())
                .enforceWorkingHours(user.isEnforceWorkingHours())
                .withinWorkingHours(user.isWithinWorkingHours())
                .build();
    }

    public UserSummaryDto mapToSummary(User user) {
        return UserSummaryDto.builder()
                .id(user.getId())
                .username(user.getUsername())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole())
                .active(user.isActive())
                .online(user.isOnline())
                .withinWorkingHours(user.isWithinWorkingHours())
                .build();
    }
}

