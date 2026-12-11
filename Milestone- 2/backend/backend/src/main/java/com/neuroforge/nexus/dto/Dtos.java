package com.neuroforge.nexus.dto;

import com.neuroforge.nexus.entity.*;
import jakarta.validation.constraints.*;
import org.springframework.data.domain.Page;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/** All request/response objects of the API in one place. */
public final class Dtos {
    private Dtos() {}

    public static final String PASSWORD_REGEX = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,64}$";
    public static final String PASSWORD_MESSAGE =
            "Password must be 8-64 characters and include upper case, lower case, a number and a special character";

    // ---- auth ----
    public record RegisterRequest(
            @NotBlank(message = "Full name is required") @Size(min = 2, max = 100, message = "Full name must be 2-100 characters") String fullName,
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email address") @Size(max = 150) String email,
            @NotBlank(message = "Password is required") @Pattern(regexp = PASSWORD_REGEX, message = PASSWORD_MESSAGE) String password,
            @NotBlank(message = "Confirm your password") String confirmPassword) {}

    public record LoginRequest(
            @NotBlank(message = "Email is required") String email,
            @NotBlank(message = "Password is required") String password) {}

    public record AuthResponse(String token, UserDto user) {}

    // ---- users ----
    public record UserDto(Long id, String fullName, String email, String role, boolean enabled, LocalDateTime createdAt) {
        public static UserDto from(User u) {
            return new UserDto(u.getId(), u.getFullName(), u.getEmail(), u.getRole().getRoleName(), u.isEnabled(), u.getCreatedAt());
        }
    }

    public record CreateUserRequest(
            @NotBlank(message = "Full name is required") @Size(min = 2, max = 100) String fullName,
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email address") @Size(max = 150) String email,
            @NotBlank(message = "Password is required") @Pattern(regexp = PASSWORD_REGEX, message = PASSWORD_MESSAGE) String password,
            @NotBlank(message = "Role is required") String role) {}

    /** password is optional: when present it resets the user's password (admin-assisted recovery). */
    public record UpdateUserRequest(
            @NotBlank(message = "Full name is required") @Size(min = 2, max = 100) String fullName,
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email address") @Size(max = 150) String email,
            @Pattern(regexp = PASSWORD_REGEX, message = PASSWORD_MESSAGE) String password) {}

    public record StatusRequest(@NotNull(message = "enabled is required") Boolean enabled) {}

    public record RoleRequest(@NotBlank(message = "Role is required") String role) {}

    public record ProfileRequest(
            @NotBlank(message = "Full name is required") @Size(min = 2, max = 100) String fullName,
            String currentPassword,
            @Pattern(regexp = PASSWORD_REGEX, message = PASSWORD_MESSAGE) String newPassword) {}

    // ---- projects ----
    public record ProjectRequest(
            @NotBlank(message = "Project name is required") @Size(max = 150) String projectName,
            @NotBlank(message = "Description is required") String description,
            @NotBlank(message = "Project type is required") @Size(max = 80) String projectType,
            @NotNull(message = "Start date is required") LocalDate startDate,
            @NotNull(message = "End date is required") LocalDate endDate,
            @NotBlank(message = "Technology stack is required") @Size(max = 500) String technologyStack,
            @NotNull(message = "Priority is required") Priority priority,
            @NotNull(message = "Status is required") ProjectStatus status,
            String requirements,
            Long managerId,
            List<Long> memberIds) {}

    public record MemberRequest(@NotNull(message = "userId is required") Long userId) {}

    public record ProjectDto(Long id, String code, String projectName, String description, String projectType,
                             LocalDate startDate, LocalDate endDate, Priority priority, ProjectStatus status,
                             String technologyStack, List<String> technologies, String requirements,
                             UserDto manager, List<UserDto> members, int memberCount,
                             LocalDateTime createdAt, LocalDateTime updatedAt) {}

    // ---- dashboard ----
    public record DashboardDto(Map<String, Long> stats, Map<String, Long> userDistribution,
                               Map<String, Long> statusSummary, List<UserDto> recentUsers,
                               List<ProjectDto> recentProjects) {}

    // ---- paging / errors ----
    public record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages) {
        public static <T> PageResponse<T> of(Page<T> p) {
            return new PageResponse<>(p.getContent(), p.getNumber(), p.getSize(), p.getTotalElements(), p.getTotalPages());
        }
    }

    public record ApiError(String timestamp, int status, String error, String message, String path, Map<String, String> details) {}
}
