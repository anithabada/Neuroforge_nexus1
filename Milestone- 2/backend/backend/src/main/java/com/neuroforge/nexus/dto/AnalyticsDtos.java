package com.neuroforge.nexus.dto;

import com.neuroforge.nexus.entity.SprintStatus;

import java.time.LocalDate;
import java.util.List;

public final class AnalyticsDtos {
    private AnalyticsDtos() {}

    public record OverviewDto(int totalSprints, int plannedSprints, int activeSprints, int completedSprints,
                              int totalTasks, int todoTasks, int inProgressTasks, int doneTasks,
                              int totalPoints, int completedPoints, int progressPercent, double averageVelocity) {}

    public record SprintProgressDto(Long sprintId, String sprintName, SprintStatus status, int totalTasks, int todoTasks,
                                    int inProgressTasks, int doneTasks, int pendingTasks, int totalPoints,
                                    int completedPoints, int progressPercent, int velocity) {}

    /** actual is null for days that have not happened yet. */
    public record BurndownPointDto(LocalDate date, double ideal, Double actual) {}

    public record BurndownDto(Long sprintId, String sprintName, LocalDate startDate, LocalDate endDate, int totalPoints,
                              List<BurndownPointDto> points, String note) {}

    public record VelocityPointDto(Long sprintId, String sprintName, int committedPoints, int completedPoints) {}

    public record VelocityDto(Long projectId, List<VelocityPointDto> sprints, double averageVelocity) {}
}
