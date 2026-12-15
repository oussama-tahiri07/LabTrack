package com.pharma.stock.user.dto;

import com.pharma.stock.user.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserResponse {
    private UUID id;
    private String username;
    private String email;
    private String firstName;
    private String lastName;
    private String fullName;
    private Role role;
    private boolean active;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    private OffsetDateTime lastActiveAt;
    private boolean online;

    private LocalTime workStartTime;
    private LocalTime workEndTime;
    private String workDays;
    private boolean enforceWorkingHours;
    private boolean withinWorkingHours;
}

