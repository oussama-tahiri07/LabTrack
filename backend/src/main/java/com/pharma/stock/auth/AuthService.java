package com.pharma.stock.auth;

import com.pharma.stock.auth.dto.AuthResponse;
import com.pharma.stock.auth.dto.LoginRequest;
import com.pharma.stock.auth.dto.RegisterRequest;
import com.pharma.stock.auth.dto.UserSummaryDto;
import com.pharma.stock.common.ApiException;
import com.pharma.stock.config.JwtTokenProvider;
import com.pharma.stock.user.Role;
import com.pharma.stock.user.User;
import com.pharma.stock.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;

    @Transactional
    public AuthResponse login(LoginRequest request) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getUsernameOrEmail(), request.getPassword())
        );

        String jwt = tokenProvider.generateToken(authentication);

        CustomUserDetails userDetails = (CustomUserDetails) authentication.getPrincipal();
        User user = userRepository.findById(userDetails.getId())
                .orElseThrow(() -> new ApiException("User record not found"));

        user.setLoggedOut(false);
        user.setLastActiveAt(java.time.LocalDateTime.now());
        userRepository.save(user);

        return AuthResponse.builder()
                .token(jwt)
                .user(mapToUserSummary(user))
                .build();
    }

    @Transactional
    public UserSummaryDto register(RegisterRequest request) {
        if (request.getRole() == Role.ROLE_SUPER_ADMIN) {
            throw new ApiException("Le rôle Super Administrateur est unique et ne peut pas être créé via l'enregistrement.");
        }
        if (userRepository.existsByUsername(request.getUsername())) {
            throw new ApiException("Username is already taken");
        }
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new ApiException("Email is already in use");
        }

        User user = User.builder()
                .username(request.getUsername())
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .firstName(request.getFirstName())
                .lastName(request.getLastName())
                .role(request.getRole())
                .active(true)
                .build();

        User saved = userRepository.save(user);
        return mapToUserSummary(saved);
    }

    public UserSummaryDto mapToUserSummary(User user) {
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

