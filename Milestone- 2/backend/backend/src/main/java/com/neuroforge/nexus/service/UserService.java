package com.neuroforge.nexus.service;

import com.neuroforge.nexus.dto.Dtos.*;
import com.neuroforge.nexus.entity.Role;
import com.neuroforge.nexus.entity.RoleNames;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.exception.ApiException;
import com.neuroforge.nexus.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class UserService {
    private final UserRepository users;
    private final RoleRepository roles;
    private final ProjectRepository projects;
    private final ProjectMemberRepository members;
    private final PasswordEncoder encoder;
    private final ProjectCleanupService cleanup;   // Milestone 2: unassign tasks

    @Transactional(readOnly = true)
    public PageResponse<UserDto> list(String q, String role, Pageable pageable) {
        String query = q == null ? "" : q.trim();
        String roleFilter = role == null ? "" : role.trim();
        if (!roleFilter.isEmpty() && !RoleNames.ALL.contains(roleFilter)) {
            throw ApiException.badRequest("Unknown role: " + roleFilter);
        }
        return PageResponse.of(users.search(query, roleFilter, pageable).map(UserDto::from));
    }

    @Transactional(readOnly = true)
    public UserDto get(Long id) {
        return UserDto.from(find(id));
    }

    /** Active Developers, Testers and DevOps Engineers who can be added to a project team. */
    @Transactional(readOnly = true)
    public List<UserDto> assignable() {
        return users.findByRoleRoleNameInAndEnabledTrueOrderByFullNameAsc(RoleNames.MEMBER_ROLES)
                .stream().map(UserDto::from).toList();
    }

    public UserDto create(CreateUserRequest r) {
        String email = r.email().trim().toLowerCase();
        if (users.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("An account with this email already exists");
        }
        User u = new User();
        u.setFullName(r.fullName().trim());
        u.setEmail(email);
        u.setPassword(encoder.encode(r.password()));
        u.setRole(findRole(r.role()));
        u.setEnabled(true);
        return UserDto.from(users.save(u));
    }

    public UserDto update(Long id, UpdateUserRequest r) {
        User u = find(id);
        String email = r.email().trim().toLowerCase();
        if (!email.equalsIgnoreCase(u.getEmail()) && users.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("An account with this email already exists");
        }
        u.setFullName(r.fullName().trim());
        u.setEmail(email);
        if (r.password() != null && !r.password().isBlank()) {
            u.setPassword(encoder.encode(r.password()));
        }
        return UserDto.from(users.save(u));
    }

    public UserDto setStatus(Long id, boolean enabled, User actor) {
        User u = find(id);
        if (u.getId().equals(actor.getId()) && !enabled) {
            throw ApiException.badRequest("You cannot deactivate your own account");
        }
        u.setEnabled(enabled);
        return UserDto.from(users.save(u));
    }

    public UserDto setRole(Long id, String roleName, User actor) {
        User u = find(id);
        if (u.getId().equals(actor.getId())) {
            throw ApiException.badRequest("You cannot change your own role");
        }
        Role newRole = findRole(roleName);
        String old = u.getRole().getRoleName();
        if (old.equals(newRole.getRoleName())) {
            return UserDto.from(u);
        }
        if (RoleNames.PROJECT_MANAGER.equals(old)) {
            long owned = projects.countByManagerId(u.getId());
            if (owned > 0) {
                throw ApiException.conflict("This user manages " + owned + " project(s). Reassign them before changing the role.");
            }
        }
        // Only Developers, Testers and DevOps Engineers can be team members.
        if (!RoleNames.MEMBER_ROLES.contains(newRole.getRoleName())) {
            members.deleteByUserId(u.getId());
            cleanup.onUserLeftTeamRoles(u.getId());
        }
        u.setRole(newRole);
        return UserDto.from(users.save(u));
    }

    private User find(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("User not found"));
    }

    private Role findRole(String name) {
        if (!RoleNames.ALL.contains(name)) {
            throw ApiException.badRequest("Unknown role: " + name);
        }
        return roles.findByRoleName(name).orElseThrow(() -> ApiException.badRequest("Unknown role: " + name));
    }
}
