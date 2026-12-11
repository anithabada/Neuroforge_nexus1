package com.neuroforge.nexus.controller;

import com.neuroforge.nexus.dto.Dtos.PageResponse;
import com.neuroforge.nexus.dto.TaskDtos.*;
import com.neuroforge.nexus.entity.Priority;
import com.neuroforge.nexus.entity.TaskStatus;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.service.TaskService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Role gates here are the first layer; TaskService repeats them together with project ownership/membership checks.
 * Status changes: Admin, Project Manager, Developer only - Testers and DevOps Engineers are rejected at this door.
 */
@RestController
@RequestMapping("/api/tasks")
@RequiredArgsConstructor
public class TaskController {
    private final TaskService service;

    private static PageRequest page(int page, int size) {
        return PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by(Sort.Direction.DESC, "createdAt"));
    }

    @GetMapping
    public PageResponse<TaskDto> list(@AuthenticationPrincipal User actor,
                                      @RequestParam(required = false) Long projectId,
                                      @RequestParam(required = false) Long sprintId,
                                      @RequestParam(required = false) TaskStatus status,
                                      @RequestParam(required = false) Priority priority,
                                      @RequestParam(defaultValue = "") String q,
                                      @RequestParam(defaultValue = "0") int page,
                                      @RequestParam(defaultValue = "20") int size) {
        return service.list(actor, projectId, sprintId, status, priority, q, page(page, size));
    }

    @GetMapping("/my")
    public PageResponse<TaskDto> mine(@AuthenticationPrincipal User actor,
                                      @RequestParam(required = false) TaskStatus status,
                                      @RequestParam(required = false) Priority priority,
                                      @RequestParam(defaultValue = "") String q,
                                      @RequestParam(defaultValue = "0") int page,
                                      @RequestParam(defaultValue = "20") int size) {
        return service.listMine(actor, status, priority, q, page(page, size));
    }

    @GetMapping("/{id}")
    public TaskDto get(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.get(actor, id);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER','TESTER')")
    @ResponseStatus(HttpStatus.CREATED)
    public TaskDto create(@AuthenticationPrincipal User actor, @Valid @RequestBody TaskRequest request) {
        return service.create(actor, request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    public TaskDto update(@AuthenticationPrincipal User actor, @PathVariable Long id,
                          @Valid @RequestBody TaskUpdateRequest request) {
        return service.update(actor, id, request);
    }

    @PatchMapping("/{id}/assignee")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    public TaskDto assign(@AuthenticationPrincipal User actor, @PathVariable Long id,
                          @RequestBody TaskAssigneeRequest request) {
        return service.assign(actor, id, request.assigneeId());
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER','DEVELOPER')")
    public TaskDto changeStatus(@AuthenticationPrincipal User actor, @PathVariable Long id,
                                @Valid @RequestBody TaskStatusRequest request) {
        return service.changeStatus(actor, id, request.status(), request.expectedVersion(), request.source());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        service.delete(actor, id);
    }

    @GetMapping("/{id}/comments")
    public List<TaskCommentDto> comments(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.listComments(actor, id);
    }

    @PostMapping("/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public TaskCommentDto addComment(@AuthenticationPrincipal User actor, @PathVariable Long id,
                                     @Valid @RequestBody TaskCommentRequest request) {
        return service.addComment(actor, id, request.body());
    }
}
