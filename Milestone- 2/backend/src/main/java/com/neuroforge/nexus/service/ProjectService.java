package com.neuroforge.nexus.service;

import com.neuroforge.nexus.dto.Dtos.*;
import com.neuroforge.nexus.entity.*;
import com.neuroforge.nexus.exception.ApiException;
import com.neuroforge.nexus.repository.ProjectMemberRepository;
import com.neuroforge.nexus.repository.ProjectRepository;
import com.neuroforge.nexus.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * Project rules (enforced here, on the server):
 *  - Admin: sees and manages every project.
 *  - Project Manager: sees and manages only projects they own.
 *  - Developer / Tester / DevOps: read-only, only projects they are a member of.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class ProjectService {
    private final ProjectRepository projects;
    private final ProjectMemberRepository members;
    private final UserRepository users;
    private final ProjectCleanupService cleanup;   // Milestone 2: sprints, tasks, issues

    // ---------- queries ----------

    @Transactional(readOnly = true)
    public PageResponse<ProjectDto> list(User actor, String q, ProjectStatus status, Pageable pageable) {
        return PageResponse.of(search(actor, q, status, pageable).map(this::toDto));
    }

    @Transactional(readOnly = true)
    public Page<Project> search(User actor, String q, ProjectStatus status, Pageable pageable) {
        String query = q == null ? "" : q.trim();
        boolean filter = status != null;
        ProjectStatus st = filter ? status : ProjectStatus.ACTIVE; // ignored when filter == false
          return switch (actor.getRole().getRoleName()) {
    case RoleNames.ADMIN ->
        projects.searchAll(query, filter, st, pageable);

    case RoleNames.PROJECT_MANAGER ->
        projects.searchManaged(actor.getId(), query, filter, st, pageable);

    case RoleNames.DEVELOPER,
         RoleNames.TESTER,
         RoleNames.DEVOPS_ENGINEER ->
        projects.searchAssigned(actor.getId(), query, filter, st, pageable);

    default ->
        throw ApiException.forbidden("Unsupported role for project access");
};
    }

    @Transactional(readOnly = true)
    public ProjectDto get(User actor, Long id) {
        Project p = find(id);
        requireAccess(actor, p);
        return toDto(p);
    }

    @Transactional(readOnly = true)
    public List<UserDto> membersOf(User actor, Long id) {
        Project p = find(id);
        requireAccess(actor, p);
        return memberDtos(p);
    }

    // ---------- commands ----------

    public ProjectDto create(User actor, ProjectRequest r) {
        requireManagerOrAdmin(actor);
        validateDates(r);
        Project p = new Project();
        apply(p, r);
        p.setManager(resolveManager(actor, r.managerId(), null));
        p = projects.save(p);
        if (r.memberIds() != null) {
            syncMembers(p, r.memberIds());
        }
        return toDto(p);
    }

    public ProjectDto update(User actor, Long id, ProjectRequest r) {
        Project p = find(id);
        requireManage(actor, p);
        validateDates(r);
        apply(p, r);
        p.setManager(resolveManager(actor, r.managerId(), p.getManager()));
        p = projects.save(p);
        if (r.memberIds() != null) {
            syncMembers(p, r.memberIds());
        }
        return toDto(p);
    }

    public void delete(User actor, Long id) {
        Project p = find(id);
        requireManage(actor, p);
        cleanup.deleteProjectData(p.getId());   // Milestone 2 data first, so no foreign key blocks the delete
        members.deleteByProjectId(p.getId());
        projects.delete(p);
    }

    public UserDto addMember(User actor, Long projectId, Long userId) {
        Project p = find(projectId);
        requireManage(actor, p);
        if (members.existsByProjectIdAndUserId(projectId, userId)) {
            throw ApiException.conflict("This user is already a member of the project");
        }
        User u = memberCandidate(userId);
        members.save(new ProjectMember(p, u));
        return UserDto.from(u);
    }

    public void removeMember(User actor, Long projectId, Long userId) {
        Project p = find(projectId);
        requireManage(actor, p);
        if (!members.existsByProjectIdAndUserId(projectId, userId)) {
            throw ApiException.notFound("This user is not a member of the project");
        }
        members.deleteByProjectIdAndUserId(projectId, userId);
        cleanup.onMemberRemoved(projectId, userId);   // their tasks in this project become unassigned
    }

    // ---------- helpers ----------

    public ProjectDto toDto(Project p) {
        List<UserDto> team = memberDtos(p);
        List<String> tech = Arrays.stream(p.getTechnologyStack().split(","))
                .map(String::trim).filter(s -> !s.isEmpty()).toList();
        return new ProjectDto(p.getId(), String.format("NFN-%03d", p.getId()), p.getProjectName(), p.getDescription(),
                p.getProjectType(), p.getStartDate(), p.getEndDate(), p.getPriority(), p.getStatus(),
                p.getTechnologyStack(), tech, p.getRequirements(), UserDto.from(p.getManager()), team,
                team.size(), p.getCreatedAt(), p.getUpdatedAt());
    }

    private List<UserDto> memberDtos(Project p) {
        return members.findByProjectId(p.getId()).stream()
                .map(m -> UserDto.from(m.getUser()))
                .sorted(Comparator.comparing(UserDto::fullName, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    private Project find(Long id) {
        return projects.findById(id).orElseThrow(() -> ApiException.notFound("Project not found"));
    }

    private void apply(Project p, ProjectRequest r) {
        p.setProjectName(r.projectName().trim());
        p.setDescription(r.description().trim());
        p.setProjectType(r.projectType().trim());
        p.setStartDate(r.startDate());
        p.setEndDate(r.endDate());
        p.setTechnologyStack(r.technologyStack().trim());
        p.setPriority(r.priority());
        p.setStatus(r.status());
        p.setRequirements(r.requirements() == null || r.requirements().isBlank() ? null : r.requirements().trim());
    }

    private void validateDates(ProjectRequest r) {
        if (r.endDate().isBefore(r.startDate())) {
            throw ApiException.badRequest("Expected end date cannot be before the start date");
        }
    }

    private boolean isAdmin(User u) {
        return RoleNames.ADMIN.equals(u.getRole().getRoleName());
    }

    private boolean isManager(User u) {
        return RoleNames.PROJECT_MANAGER.equals(u.getRole().getRoleName());
    }

    private void requireManagerOrAdmin(User actor) {
        if (!isAdmin(actor) && !isManager(actor)) {
            throw ApiException.forbidden("Only Admins and Project Managers can do this");
        }
    }

    private void requireManage(User actor, Project p) {
        boolean owner = isManager(actor) && p.getManager().getId().equals(actor.getId());
        if (!isAdmin(actor) && !owner) {
            throw ApiException.forbidden("You can only change projects that you manage");
        }
    }

    private void requireAccess(User actor, Project p) {
        boolean ok = isAdmin(actor)
                || p.getManager().getId().equals(actor.getId())
                || members.existsByProjectIdAndUserId(p.getId(), actor.getId());
        if (!ok) {
            throw ApiException.forbidden("You do not have access to this project");
        }
    }

    /** A Project Manager always owns what they create. An Admin picks the manager. */
    private User resolveManager(User actor, Long managerId, User current) {
        if (isManager(actor)) {
            return current != null ? current : users.findById(actor.getId()).orElseThrow();
        }
        if (managerId == null) {
            if (current != null) return current;
            throw ApiException.badRequest("Select a project manager");
        }
        User m = users.findById(managerId).orElseThrow(() -> ApiException.badRequest("Selected project manager does not exist"));
        if (!RoleNames.PROJECT_MANAGER.equals(m.getRole().getRoleName()) || !m.isEnabled()) {
            throw ApiException.badRequest("Selected user is not an active Project Manager");
        }
        return m;
    }

    private User memberCandidate(Long userId) {
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User not found"));
        if (!RoleNames.MEMBER_ROLES.contains(u.getRole().getRoleName()) || !u.isEnabled()) {
            throw ApiException.badRequest(u.getFullName() + " cannot be added: only active Developers, Testers and DevOps Engineers can join a team");
        }
        return u;
    }

    private void syncMembers(Project p, List<Long> wanted) {
        Set<Long> desired = new HashSet<>(wanted);
        Set<Long> current = new HashSet<>();
        List<Long> removed = new ArrayList<>();
        for (ProjectMember m : members.findByProjectId(p.getId())) {
            current.add(m.getUser().getId());
            if (!desired.contains(m.getUser().getId())) {
                members.delete(m);
                removed.add(m.getUser().getId());
            }
        }
        for (Long uid : removed) {
            cleanup.onMemberRemoved(p.getId(), uid);
        }
        for (Long uid : desired) {
            if (!current.contains(uid)) {
                members.save(new ProjectMember(p, memberCandidate(uid)));
            }
        }
    }
}
