package com.pharma.stock.user;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.pharma.stock.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User extends BaseEntity {

    @Column(nullable = false, unique = true, length = 50)
    private String username;

    @Column(nullable = false, unique = true, length = 100)
    private String email;

    @JsonIgnore
    @Column(nullable = false)
    private String password;

    @Column(name = "first_name", nullable = false, length = 50)
    private String firstName;

    @Column(name = "last_name", nullable = false, length = 50)
    private String lastName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role;

    @Builder.Default
    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Column(name = "last_active_at")
    private LocalDateTime lastActiveAt;

    @Column(name = "logged_out")
    @Builder.Default
    private Boolean loggedOut = Boolean.FALSE;

    @Column(name = "work_start_time")
    @Builder.Default
    private LocalTime workStartTime = LocalTime.of(8, 0);

    @Column(name = "work_end_time")
    @Builder.Default
    private LocalTime workEndTime = LocalTime.of(18, 0);

    @Column(name = "work_days", length = 100)
    @Builder.Default
    private String workDays = "MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY";

    @Column(name = "enforce_working_hours")
    @Builder.Default
    private Boolean enforceWorkingHours = Boolean.FALSE;

    public boolean isEnforceWorkingHours() {
        return Boolean.TRUE.equals(enforceWorkingHours);
    }

    public boolean isOnline() {
        if (Boolean.TRUE.equals(loggedOut) || lastActiveAt == null) return false;
        long diffSeconds = Math.abs(ChronoUnit.SECONDS.between(lastActiveAt, LocalDateTime.now()));
        // Actif si moins de 5 minutes (300s) ou si décalage horaire d'1h entre JVM et DB (3600s ± 300s)
        return diffSeconds <= 300 || Math.abs(diffSeconds - 3600) <= 300;
    }

    public boolean isWithinWorkingHours() {
        LocalDateTime now = LocalDateTime.now();
        DayOfWeek currentDay = now.getDayOfWeek();
        if (workDays != null && !workDays.isBlank()) {
            if (!workDays.toUpperCase().contains(currentDay.name())) {
                return false;
            }
        }
        LocalTime currentTime = now.toLocalTime();
        LocalTime start = workStartTime != null ? workStartTime : LocalTime.of(8, 0);
        LocalTime end = workEndTime != null ? workEndTime : LocalTime.of(18, 0);
        return !currentTime.isBefore(start) && !currentTime.isAfter(end);
    }

    public String getFullName() {
        return firstName + " " + lastName;
    }
}

