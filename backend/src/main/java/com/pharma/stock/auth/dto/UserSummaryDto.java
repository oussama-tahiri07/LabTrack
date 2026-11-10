package com.pharma.stock.auth.dto;

import com.pharma.stock.user.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserSummaryDto {
    private UUID id;
    private String username;
    private String email;
    private String fullName;
    private Role role;
    private boolean active;
    private boolean online;
    private boolean withinWorkingHours;
}

