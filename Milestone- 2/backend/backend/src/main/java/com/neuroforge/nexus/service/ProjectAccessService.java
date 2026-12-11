package com.neuroforge.nexus.service;

import com.neuroforge.nexus.entity.Project;
import com.neuroforge.nexus.entity.RoleNames;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.exception.ApiException;
import com.neuroforge.nexus.repository.ProjectMemberRepository;
import com.neuroforge.nexus.repository.ProjectRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The Milestone 1 project-access rules, shared by the Milestone 2 services so every sprint, task, comment and issue
 * check goes through one definition:
 *  - Admin: every project (existing Milestone 1 behaviour).
 *  - Project Manager: projects they manage.
 *  - Developer / Tester / DevOps: projects they are a member of.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProjectAccessService {
    private final ProjectRepository projects;
    private final ProjectMemberRepository members;

    public Project findProject(Long id) {
        return projects.findById(id).orElseThrow(() -> ApiException.notFound("Project not found"));
    }

    public boolean isAdmin(User u) {
        return RoleNames.ADMIN.equals(u.getRole().getRoleName());
    }

    public String roleOf(User u) {
        return u.getRole().getRoleName();
    }

    public boolean canAccess(User u, Project p) {
        return isAdmin(u)
                || p.getManager().getId().equals(u.getId())
                || members.existsByProjectIdAndUserId(p.getId(), u.getId());
    }

    /** Admin, or the Project Manager who owns the project. */
    public boolean canManage(User u, Project p) {
        boolean owner = RoleNames.PROJECT_MANAGER.equals(roleOf(u)) && p.getManager().getId().equals(u.getId());
        return isAdmin(u) || owner;
    }

    public void requireAccess(User u, Project p) {
        if (!canAccess(u, p)) {
            throw ApiException.forbidden("You do not have access to this project");
        }
    }

    public void requireManage(User u, Project p) {
        if (!canManage(u, p)) {
            throw ApiException.forbidden("You can only manage projects that you own");
        }
    }
}
