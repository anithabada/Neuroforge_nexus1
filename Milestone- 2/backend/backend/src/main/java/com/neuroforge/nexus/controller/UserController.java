package com.neuroforge.nexus.controller;

import com.neuroforge.nexus.dto.Dtos.*;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.service.UserService;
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
@RequestMapping("/api/users")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class UserController {
    private final UserService service;

    @GetMapping
    public PageResponse<UserDto> list(@RequestParam(defaultValue = "") String q,
                                      @RequestParam(defaultValue = "") String role,
                                      @RequestParam(defaultValue = "0") int page,
                                      @RequestParam(defaultValue = "10") int size) {
        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "createdAt"));
        return service.list(q, role, pageable);
    }

    /** Developers, Testers and DevOps Engineers that can be added to a team. Needed by Project Managers too. */
    @GetMapping("/assignable")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    public List<UserDto> assignable() {
        return service.assignable();
    }

    @GetMapping("/{id}")
    public UserDto get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserDto create(@Valid @RequestBody CreateUserRequest request) {
        return service.create(request);
    }

    @PutMapping("/{id}")
    public UserDto update(@PathVariable Long id, @Valid @RequestBody UpdateUserRequest request) {
        return service.update(id, request);
    }

    @PatchMapping("/{id}/status")
    public UserDto status(@PathVariable Long id, @Valid @RequestBody StatusRequest request,
                          @AuthenticationPrincipal User actor) {
        return service.setStatus(id, request.enabled(), actor);
    }

    @PatchMapping("/{id}/role")
    public UserDto role(@PathVariable Long id, @Valid @RequestBody RoleRequest request,
                        @AuthenticationPrincipal User actor) {
        return service.setRole(id, request.role(), actor);
    }
}
