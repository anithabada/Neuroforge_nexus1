package com.neuroforge.nexus.controller;

import com.neuroforge.nexus.dto.Dtos.*;
import com.neuroforge.nexus.entity.ProjectStatus;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.service.ProjectService;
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
@RequestMapping("/api/projects")
@RequiredArgsConstructor
public class ProjectController {
    private final ProjectService service;

    /** Scope depends on the caller's role - see ProjectService. */
    @GetMapping
    public PageResponse<ProjectDto> list(@AuthenticationPrincipal User actor,
                                         @RequestParam(defaultValue = "") String q,
                                         @RequestParam(required = false) ProjectStatus status,
                                         @RequestParam(defaultValue = "0") int page,
                                         @RequestParam(defaultValue = "9") int size) {
        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "createdAt"));
        return service.list(actor, q, status, pageable);
    }

    @GetMapping("/{id}")
    public ProjectDto get(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.get(actor, id);
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectDto create(@AuthenticationPrincipal User actor, @Valid @RequestBody ProjectRequest request) {
        return service.create(actor, request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    public ProjectDto update(@AuthenticationPrincipal User actor, @PathVariable Long id,
                             @Valid @RequestBody ProjectRequest request) {
        return service.update(actor, id, request);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        service.delete(actor, id);
    }

    @GetMapping("/{id}/members")
    public List<UserDto> members(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.membersOf(actor, id);
    }

    @PostMapping("/{id}/members")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    @ResponseStatus(HttpStatus.CREATED)
    public UserDto addMember(@AuthenticationPrincipal User actor, @PathVariable Long id,
                             @Valid @RequestBody MemberRequest request) {
        return service.addMember(actor, id, request.userId());
    }

    @DeleteMapping("/{id}/members/{userId}")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@AuthenticationPrincipal User actor, @PathVariable Long id, @PathVariable Long userId) {
        service.removeMember(actor, id, userId);
    }
}
