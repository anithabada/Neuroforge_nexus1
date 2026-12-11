package com.neuroforge.nexus.dto;

import com.neuroforge.nexus.dto.Dtos.UserDto;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class IssueDtos {
    private IssueDtos() {}

    public record IssueRequest(
            @NotNull(message = "Project is required") Long projectId,
            @NotBlank(message = "Issue title is required") @Size(max = 50, message = "Issue title cannot exceed 50 characters") String title,
            @NotBlank(message = "Please describe the issue") @Size(max = 2000, message = "Description cannot exceed 2000 characters") String description) {}

    public record IssueDto(Long id, Long projectId, String projectName, UserDto reporter, String title, String description,
                           LocalDateTime createdAt) {}
}
