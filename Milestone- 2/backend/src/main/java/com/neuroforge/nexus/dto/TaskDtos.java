package com.neuroforge.nexus.dto;

import com.neuroforge.nexus.dto.Dtos.UserDto;
import com.neuroforge.nexus.entity.Priority;
import com.neuroforge.nexus.entity.SprintStatus;
import com.neuroforge.nexus.entity.TaskStatus;
import com.neuroforge.nexus.entity.TaskType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;

public final class TaskDtos {
    private TaskDtos() {}

    /** There is deliberately no status here: every task starts in TODO. */
    public record TaskRequest(
            @NotNull(message = "Sprint is required") Long sprintId,
            @NotBlank(message = "Task title is required") @Size(max = 150, message = "Task title cannot exceed 150 characters") String title,
            @Size(max = 4000, message = "Description cannot exceed 4000 characters") String description,
            @NotNull(message = "Task type is required") TaskType type,
            @NotNull(message = "Priority is required") Priority priority,
            @NotNull(message = "Story points are required") @Min(value = 0, message = "Story points must be 0, 1, 2, 3, 5, 8 or 13")
            @Max(value = 13, message = "Story points must be 0, 1, 2, 3, 5, 8 or 13") Integer storyPoints,
            LocalDate dueDate,
            Long assigneeId) {}

    /** Editing never changes status or assignee; those have their own endpoints and rules. */
    public record TaskUpdateRequest(
            @NotNull(message = "Sprint is required") Long sprintId,
            @NotBlank(message = "Task title is required") @Size(max = 150, message = "Task title cannot exceed 150 characters") String title,
            @Size(max = 4000, message = "Description cannot exceed 4000 characters") String description,
            @NotNull(message = "Task type is required") TaskType type,
            @NotNull(message = "Priority is required") Priority priority,
            @NotNull(message = "Story points are required") @Min(value = 0, message = "Story points must be 0, 1, 2, 3, 5, 8 or 13")
            @Max(value = 13, message = "Story points must be 0, 1, 2, 3, 5, 8 or 13") Integer storyPoints,
            LocalDate dueDate) {}

    /** expectedVersion (optional) detects a stale board; source is BOARD (Kanban) or FORM. */
    public record TaskStatusRequest(@NotNull(message = "Status is required") TaskStatus status, Long expectedVersion, String source) {}

    /** assigneeId = null un-assigns the task. */
    public record TaskAssigneeRequest(Long assigneeId) {}

    public record TaskCommentRequest(
            @NotBlank(message = "Comment cannot be empty") @Size(max = 1000, message = "Comment cannot exceed 1000 characters") String body) {}

    public record TaskCommentDto(Long id, Long taskId, UserDto author, String body, LocalDateTime createdAt) {}

    public record TaskDto(Long id, Long projectId, String projectName, Long sprintId, String sprintName, SprintStatus sprintStatus,
                          String title, String description, TaskType type, Priority priority, TaskStatus status, int storyPoints,
                          LocalDate dueDate, UserDto assignee, UserDto createdBy, LocalDateTime completedAt, Long version,
                          boolean canEdit, boolean canChangeStatus, long commentCount,
                          LocalDateTime createdAt, LocalDateTime updatedAt) {}
}
