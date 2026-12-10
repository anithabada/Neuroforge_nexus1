package com.neuroforge.nexus.service;

import com.neuroforge.nexus.dto.Dtos.*;
import com.neuroforge.nexus.entity.*;
import com.neuroforge.nexus.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardService {
    private final UserRepository users;
    private final ProjectRepository projects;
    private final ProjectMemberRepository members;
    private final ProjectService projectService;

    private static final Sort NEWEST = Sort.by(Sort.Direction.DESC, "updatedAt");

    public DashboardDto admin() {
        Map<String, Long> stats = new LinkedHashMap<>();
        stats.put("totalUsers", users.count());
        stats.put("totalProjects", projects.count());
        stats.put("projectManagers", users.countByRoleRoleName(RoleNames.PROJECT_MANAGER));
        stats.put("developers", users.countByRoleRoleName(RoleNames.DEVELOPER));
        stats.put("testers", users.countByRoleRoleName(RoleNames.TESTER));
        stats.put("devopsEngineers", users.countByRoleRoleName(RoleNames.DEVOPS_ENGINEER));

        Map<String, Long> distribution = new LinkedHashMap<>();
        distribution.put("Admins", users.countByRoleRoleName(RoleNames.ADMIN));
        distribution.put("Project Managers", stats.get("projectManagers"));
        distribution.put("Developers", stats.get("developers"));
        distribution.put("Testers", stats.get("testers"));
        distribution.put("DevOps Engineers", stats.get("devopsEngineers"));

        Map<String, Long> status = new LinkedHashMap<>();
        for (ProjectStatus s : ProjectStatus.values()) {
            status.put(s.name(), projects.countByStatus(s));
        }
        var recentProjects = projects.searchAll("", false, ProjectStatus.ACTIVE, PageRequest.of(0, 5, NEWEST))
                .map(projectService::toDto).getContent();
        var recentUsers = users.findTop5ByOrderByCreatedAtDesc().stream().map(UserDto::from).toList();
        return new DashboardDto(stats, distribution, status, recentUsers, recentProjects);
    }

    public DashboardDto manager(User actor) {
        List<Project> mine = projects.searchManaged(actor.getId(), "", false, ProjectStatus.ACTIVE,
                PageRequest.of(0, 200, NEWEST)).getContent();
        Map<String, Long> stats = new LinkedHashMap<>();
        stats.put("totalProjects", (long) mine.size());
        stats.put("activeProjects", count(mine, ProjectStatus.ACTIVE));
        stats.put("completedProjects", count(mine, ProjectStatus.COMPLETED));
        stats.put("teamMembers", members.countDistinctMembersForManager(actor.getId()));
        return new DashboardDto(stats, Map.of(), statusSummary(mine), List.of(), recent(mine));
    }

    /** Used by Developer, Tester and DevOps dashboards (read-only view of assigned projects). */
    public DashboardDto member(User actor) {
        List<Project> mine = projects.searchAssigned(actor.getId(), "", false, ProjectStatus.ACTIVE,
                PageRequest.of(0, 200, NEWEST)).getContent();
        Set<String> tech = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        long withRequirements = 0;
        for (Project p : mine) {
            Arrays.stream(p.getTechnologyStack().split(",")).map(String::trim).filter(s -> !s.isEmpty()).forEach(tech::add);
            if (p.getRequirements() != null && !p.getRequirements().isBlank()) withRequirements++;
        }
        Map<String, Long> stats = new LinkedHashMap<>();
        stats.put("assignedProjects", (long) mine.size());
        stats.put("activeProjects", count(mine, ProjectStatus.ACTIVE));
        stats.put("completedProjects", count(mine, ProjectStatus.COMPLETED));
        stats.put("requirementsDocumented", withRequirements);
        stats.put("technologiesInUse", (long) tech.size());
        return new DashboardDto(stats, Map.of(), statusSummary(mine), List.of(), recent(mine));
    }

    private long count(List<Project> list, ProjectStatus s) {
        return list.stream().filter(p -> p.getStatus() == s).count();
    }

    private Map<String, Long> statusSummary(List<Project> list) {
        Map<String, Long> m = new LinkedHashMap<>();
        for (ProjectStatus s : ProjectStatus.values()) m.put(s.name(), count(list, s));
        return m;
    }

    private List<ProjectDto> recent(List<Project> list) {
        return list.stream().limit(5).map(projectService::toDto).toList();
    }
}
