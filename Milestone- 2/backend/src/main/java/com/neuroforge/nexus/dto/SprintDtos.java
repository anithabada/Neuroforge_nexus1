package com.neuroforge.nexus.dto;

import com.neuroforge.nexus.entity.SprintStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;

public final class SprintDtos {
    private SprintDtos() {}

    public record SprintRequest(
            @NotNull(message = "Project is required") Long projectId,
            @NotBlank(message = "Sprint name is required") @Size(max = 100, message = "Sprint name cannot exceed 100 characters") String name,
            @NotBlank(message = "Sprint goal is required") @Size(max = 1000, message = "Sprint goal cannot exceed 1000 characters") String goal,
            @NotNull(message = "Start date is required") LocalDate startDate,
            @NotNull(message = "End date is required") LocalDate endDate) {}

    public record SprintUpdateRequest(
            @NotBlank(message = "Sprint name is required") @Size(max = 100, message = "Sprint name cannot exceed 100 characters") String name,
            @NotBlank(message = "Sprint goal is required") @Size(max = 1000, message = "Sprint goal cannot exceed 1000 characters") String goal,
            @NotNull(message = "Start date is required") LocalDate startDate,
            @NotNull(message = "End date is required") LocalDate endDate) {}

    public record SprintDto(Long id, Long projectId, String projectName, String name, String goal, SprintStatus status,
                            LocalDate startDate, LocalDate endDate, int totalTasks, int completedTasks, int totalPoints,
                            int completedPoints, int progressPercent, boolean canManage,
                            LocalDateTime createdAt, LocalDateTime updatedAt) {}
}
