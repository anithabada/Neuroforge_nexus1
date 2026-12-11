package com.neuroforge.nexus.service;

import com.neuroforge.nexus.entity.Task;
import com.neuroforge.nexus.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Keeps Milestone 2 data consistent when Milestone 1 operations remove a project, a team member or a team role.
 * Called from ProjectService and UserService inside their own transactions.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class ProjectCleanupService {
    private final TaskRepository tasks;
    private final TaskCommentRepository comments;
    private final SprintRepository sprints;
    private final IssueRepository issues;
    private final NotificationRepository notifications;

    /** Removes everything that belongs to a project, children first, so no foreign key blocks the project delete. */
    public void deleteProjectData(Long projectId) {
        List<Task> projectTasks = tasks.findByProjectId(projectId);
        for (Task t : projectTasks) {
            comments.deleteByTaskId(t.getId());
        }
        tasks.deleteAll(projectTasks);
        sprints.deleteByProjectId(projectId);
        issues.deleteByProjectId(projectId);
        notifications.deleteByProjectId(projectId);
    }

    /** A member removed from a project no longer holds that project's tasks. */
    public void onMemberRemoved(Long projectId, Long userId) {
        tasks.unassignInProject(userId, projectId, LocalDateTime.now());
    }

    /** A user who can no longer be a team member (role changed to Admin or Project Manager) is unassigned everywhere. */
    public void onUserLeftTeamRoles(Long userId) {
        tasks.unassignEverywhere(userId, LocalDateTime.now());
    }
}
