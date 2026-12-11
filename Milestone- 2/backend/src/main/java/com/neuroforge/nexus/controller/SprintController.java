package com.neuroforge.nexus.controller;

import com.neuroforge.nexus.dto.Dtos.PageResponse;
import com.neuroforge.nexus.dto.SprintDtos.*;
import com.neuroforge.nexus.dto.TaskDtos.TaskDto;
import com.neuroforge.nexus.entity.SprintStatus;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.service.SprintService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/sprints")
@RequiredArgsConstructor
public class SprintController {
    private final SprintService service;

    private static PageRequest page(int page, int size) {
        return PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by(Sort.Direction.DESC, "startDate"));
    }

    @GetMapping
    public PageResponse<SprintDto> list(@AuthenticationPrincipal User actor,
                                        @RequestParam(required = false) Long projectId,
                                        @RequestParam(required = false) SprintStatus status,
                                        @RequestParam(defaultValue = "0") int page,
                                        @RequestParam(defaultValue = "20") int size) {
        return service.list(actor, projectId, status, page(page, size));
    }

    @GetMapping("/active")
    public PageResponse<SprintDto> active(@AuthenticationPrincipal User actor,
                                          @RequestParam(required = false) Long projectId,
                                          @RequestParam(defaultValue = "0") int page,
                                          @RequestParam(defaultValue = "20") int size) {
        return service.list(actor, projectId, SprintStatus.ACTIVE, page(page, size));
    }

    @GetMapping("/completed")
    public PageResponse<SprintDto> completed(@AuthenticationPrincipal User actor,
                                             @RequestParam(required = false) Long projectId,
                                             @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "20") int size) {
        return service.list(actor, projectId, SprintStatus.COMPLETED, page(page, size));
    }

    @GetMapping("/{id}")
    public SprintDto get(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.get(actor, id);
    }

    @GetMapping("/{id}/tasks")
    public List<TaskDto> tasks(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.tasksOf(actor, id);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    @ResponseStatus(HttpStatus.CREATED)
    public SprintDto create(@AuthenticationPrincipal User actor, @Valid @RequestBody SprintRequest request) {
        return service.create(actor, request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    public SprintDto update(@AuthenticationPrincipal User actor, @PathVariable Long id,
                            @Valid @RequestBody SprintUpdateRequest request) {
        return service.update(actor, id, request);
    }

    @PostMapping("/{id}/start")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    public SprintDto start(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.start(actor, id);
    }

    @PostMapping("/{id}/complete")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    public SprintDto complete(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.complete(actor, id);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        service.delete(actor, id);
    }
}
