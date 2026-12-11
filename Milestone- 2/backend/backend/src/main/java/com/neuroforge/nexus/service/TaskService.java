package com.neuroforge.nexus.service;

import com.neuroforge.nexus.dto.Dtos.PageResponse;
import com.neuroforge.nexus.dto.Dtos.UserDto;
import com.neuroforge.nexus.dto.TaskDtos.*;
import com.neuroforge.nexus.entity.*;
import com.neuroforge.nexus.event.EventMessage;
import com.neuroforge.nexus.exception.ApiException;
import com.neuroforge.nexus.kafka.OutboxService;
import com.neuroforge.nexus.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

/**
 * Task rules (the five-role matrix, enforced here on the server):
 *  - Create / edit / assign / delete: Admin, or the Project Manager who owns the project.
 *    A Tester may additionally report a BUG: type BUG only, never assigned, always starts in TODO.
 *  - Change status: Admin, the owning Project Manager, or a Developer for a task assigned to THEM.
 *    Testers and DevOps Engineers can never change a status, whatever endpoint they call.
 *  - Comment and view: anyone with access to the project (Admin: all, PM: own, others: member projects).
 * Status changes go only through changeStatus(); the edit endpoint has no status field.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class TaskService {
    private final TaskRepository tasks;
    private final SprintRepository sprints;
    private final TaskCommentRepository comments;
    private final ProjectMemberRepository members;
    private final UserRepository users;
    private final ProjectAccessService access;
    private final OutboxService outbox;

    // ---------- queries ----------

    @Transactional(readOnly = true)
    public PageResponse<TaskDto> list(User actor, Long projectId, Long sprintId, TaskStatus status, Priority priority,
                                      String q, Pageable pageable) {
        if (projectId != null) {
            access.requireAccess(actor, access.findProject(projectId));
        }
        if (sprintId != null) {
            access.requireAccess(actor, findSprint(sprintId).getProject());
        }
        return search(actor, projectId, sprintId, 0L, status, priority, q, pageable);
    }

    /** Tasks assigned to the logged-in user. */
    @Transactional(readOnly = true)
    public PageResponse<TaskDto> listMine(User actor, TaskStatus status, Priority priority, String q, Pageable pageable) {
        return search(actor, null, null, actor.getId(), status, priority, q, pageable);
    }

    @Transactional(readOnly = true)
    public List<TaskDto> listForProject(User actor, Long projectId) {
        Project p = access.findProject(projectId);
        access.requireAccess(actor, p);
        return tasks.findByProjectId(projectId).stream()
                .sorted(Comparator.comparing(Task::getId))
                .map(t -> toDto(t, actor)).toList();
    }

    /** Caller has already checked access to the sprint's project. */
    @Transactional(readOnly = true)
    public List<TaskDto> listBySprint(User actor, Sprint sprint) {
        return tasks.findBySprintId(sprint.getId()).stream()
                .sorted(Comparator.comparing(Task::getId))
                .map(t -> toDto(t, actor)).toList();
    }

    @Transactional(readOnly = true)
    public TaskDto get(User actor, Long id) {
        Task t = find(id);
        access.requireAccess(actor, t.getProject());
        return toDto(t, actor);
    }

    private PageResponse<TaskDto> search(User actor, Long projectId, Long sprintId, Long assigneeId, TaskStatus status,
                                         Priority priority, String q, Pageable pageable) {
        var page = tasks.search(access.isAdmin(actor), actor.getId(),
                projectId == null ? 0L : projectId, sprintId == null ? 0L : sprintId, assigneeId,
                status != null, status == null ? TaskStatus.TODO : status,
                priority != null, priority == null ? Priority.LOW : priority,
                q == null ? "" : q.trim(), pageable);
        return PageResponse.of(page.map(t -> toDto(t, actor)));
    }

    // ---------- commands ----------

    public TaskDto create(User actor, TaskRequest r) {
        Sprint sprint = findSprint(r.sprintId());
        Project project = sprint.getProject();
        String role = access.roleOf(actor);

        if (access.canManage(actor, project)) {
            // Admin or owning Project Manager: full rights
        } else if (RoleNames.TESTER.equals(role)) {
            access.requireAccess(actor, project);
            if (r.type() != TaskType.BUG) {
                throw ApiException.forbidden("Testers can only report BUG tasks");
            }
            if (r.assigneeId() != null) {
                throw ApiException.forbidden("Testers cannot assign tasks. The Project Manager will review the bug");
            }
        } else {
            throw ApiException.forbidden("You do not have permission to create tasks");
        }

        requireOpenSprint(sprint);
        validatePoints(r.storyPoints());
        User assignee = r.assigneeId() == null ? null : eligibleAssignee(project.getId(), r.assigneeId());

        Task t = new Task();
        t.setProject(project);
        t.setSprint(sprint);
        t.setTitle(r.title().trim());
        t.setDescription(clean(r.description()));
        t.setType(r.type());
        t.setPriority(r.priority());
        t.setStatus(TaskStatus.TODO);
        t.setStoryPoints(r.storyPoints());
        t.setDueDate(r.dueDate());
        t.setAssignee(assignee);
        t.setCreatedBy(users.findById(actor.getId()).orElseThrow(() -> ApiException.notFound("User not found")));
        t = tasks.save(t);

        outbox.enqueue(EventMessage.forTask(EventType.TASK_CREATED, t, actor, null, null, null));
        if (assignee != null) {
            outbox.enqueue(EventMessage.forTask(EventType.TASK_ASSIGNED, t, actor, null, null, null));
        }
        return toDto(t, actor);
    }

    /** Admin / owning Project Manager only. Never touches status or assignee. */
    public TaskDto update(User actor, Long id, TaskUpdateRequest r) {
        Task t = find(id);
        requireManage(actor, t);
        requireOpenSprint(t.getSprint());
        validatePoints(r.storyPoints());

        if (!r.sprintId().equals(t.getSprint().getId())) {
            Sprint target = findSprint(r.sprintId());
            if (!target.getProject().getId().equals(t.getProject().getId())) {
                throw ApiException.badRequest("The selected sprint belongs to a different project");
            }
            requireOpenSprint(target);
            t.setSprint(target);
        }
        t.setTitle(r.title().trim());
        t.setDescription(clean(r.description()));
        t.setType(r.type());
        t.setPriority(r.priority());
        t.setStoryPoints(r.storyPoints());
        t.setDueDate(r.dueDate());
        t = tasks.save(t);

        outbox.enqueue(EventMessage.forTask(EventType.TASK_UPDATED, t, actor, null, null, null));
        return toDto(t, actor);
    }

    /** Admin / owning Project Manager only. assigneeId = null removes the assignee. */
    public TaskDto assign(User actor, Long id, Long assigneeId) {
        Task t = find(id);
        requireManage(actor, t);
        requireOpenSprint(t.getSprint());

        Long previous = t.getAssignee() == null ? null : t.getAssignee().getId();
        User assignee = assigneeId == null ? null : eligibleAssignee(t.getProject().getId(), assigneeId);
        t.setAssignee(assignee);
        t = tasks.save(t);

        if (assignee != null && !assignee.getId().equals(previous)) {
            outbox.enqueue(EventMessage.forTask(EventType.TASK_ASSIGNED, t, actor, null, null, null));
        } else if (assignee == null && previous != null) {
            outbox.enqueue(EventMessage.forTask(EventType.TASK_UPDATED, t, actor, null, null, null));
        }
        return toDto(t, actor);
    }

    /** The only way a task's status changes (Kanban board and forms both end up here). */
    public TaskDto changeStatus(User actor, Long id, TaskStatus newStatus, Long expectedVersion, String source) {
        Task t = find(id);
        String role = access.roleOf(actor);

        if (access.canManage(actor, t.getProject())) {
            // Admin or owning Project Manager
        } else if (RoleNames.TESTER.equals(role) || RoleNames.DEVOPS_ENGINEER.equals(role)) {
            throw ApiException.forbidden("Testers and DevOps Engineers cannot change task status");
        } else if (RoleNames.DEVELOPER.equals(role)) {
            access.requireAccess(actor, t.getProject());
            if (t.getAssignee() == null || !t.getAssignee().getId().equals(actor.getId())) {
                throw ApiException.forbidden("You can only change the status of tasks assigned to you");
            }
        } else {
            throw ApiException.forbidden("You can only change tasks in projects that you manage");
        }

        requireOpenSprint(t.getSprint());
        if (expectedVersion != null && !expectedVersion.equals(t.getVersion())) {
            throw ApiException.conflict("This task was changed by someone else. Refresh the board and try again");
        }
        TaskStatus old = t.getStatus();
        if (old == newStatus) {
            return toDto(t, actor);
        }
        t.setStatus(newStatus);
        t.setCompletedAt(newStatus == TaskStatus.DONE ? LocalDateTime.now() : null);
        t = tasks.saveAndFlush(t);

        String src = "BOARD".equalsIgnoreCase(source) ? "BOARD" : "FORM";
        outbox.enqueue(EventMessage.forTask(EventType.TASK_STATUS_CHANGED, t, actor, old, newStatus, src));
        if (newStatus == TaskStatus.DONE) {
            outbox.enqueue(EventMessage.forTask(EventType.TASK_COMPLETED, t, actor, old, newStatus, src));
        }
        return toDto(t, actor);
    }

    public void delete(User actor, Long id) {
        Task t = find(id);
        requireManage(actor, t);
        requireOpenSprint(t.getSprint());
        comments.deleteByTaskId(id);
        tasks.delete(t);
    }

    // ---------- comments (any role with access to the project; never changes the task) ----------

    @Transactional(readOnly = true)
    public List<TaskCommentDto> listComments(User actor, Long taskId) {
        Task t = find(taskId);
        access.requireAccess(actor, t.getProject());
        return comments.findByTaskIdOrderByCreatedAtAsc(taskId).stream().map(this::toCommentDto).toList();
    }

    public TaskCommentDto addComment(User actor, Long taskId, String body) {
        Task t = find(taskId);
        access.requireAccess(actor, t.getProject());
        String text = body == null ? "" : body.trim();
        if (text.isEmpty()) {
            throw ApiException.badRequest("Comment cannot be empty");
        }
        TaskComment c = new TaskComment();
        c.setTask(t);
        c.setAuthor(users.findById(actor.getId()).orElseThrow(() -> ApiException.notFound("User not found")));
        c.setBody(text);
        return toCommentDto(comments.save(c));
    }

    // ---------- helpers ----------

    public TaskDto toDto(Task t, User actor) {
        return new TaskDto(t.getId(), t.getProject().getId(), t.getProject().getProjectName(), t.getSprint().getId(),
                t.getSprint().getName(), t.getSprint().getStatus(), t.getTitle(), t.getDescription(), t.getType(),
                t.getPriority(), t.getStatus(), t.getStoryPoints(), t.getDueDate(),
                t.getAssignee() == null ? null : UserDto.from(t.getAssignee()), UserDto.from(t.getCreatedBy()),
                t.getCompletedAt(), t.getVersion(), canEdit(actor, t), canChangeStatus(actor, t),
                comments.countByTaskId(t.getId()), t.getCreatedAt(), t.getUpdatedAt());
    }

    private TaskCommentDto toCommentDto(TaskComment c) {
        return new TaskCommentDto(c.getId(), c.getTask().getId(), UserDto.from(c.getAuthor()), c.getBody(), c.getCreatedAt());
    }

    private boolean canEdit(User actor, Task t) {
        return t.getSprint().getStatus() != SprintStatus.COMPLETED && access.canManage(actor, t.getProject());
    }

    /** Mirrors changeStatus() so the UI only offers moves the server will accept. */
    private boolean canChangeStatus(User actor, Task t) {
        if (t.getSprint().getStatus() == SprintStatus.COMPLETED) return false;
        if (access.canManage(actor, t.getProject())) return true;
        return RoleNames.DEVELOPER.equals(access.roleOf(actor))
                && t.getAssignee() != null && t.getAssignee().getId().equals(actor.getId())
                && access.canAccess(actor, t.getProject());
    }

    private Task find(Long id) {
        return tasks.findById(id).orElseThrow(() -> ApiException.notFound("Task not found"));
    }

    private Sprint findSprint(Long id) {
        return sprints.findById(id).orElseThrow(() -> ApiException.notFound("Sprint not found"));
    }

    private void requireManage(User actor, Task t) {
        if (!access.canManage(actor, t.getProject())) {
            throw ApiException.forbidden("Only the Project Manager of this project or an Admin can do this");
        }
    }

    private void requireOpenSprint(Sprint s) {
        if (s.getStatus() == SprintStatus.COMPLETED) {
            throw ApiException.conflict("This sprint is completed and its tasks can no longer be changed");
        }
    }

    private void validatePoints(Integer points) {
        if (points == null || !StoryPoints.ALLOWED.contains(points)) {
            throw ApiException.badRequest("Story points must be one of " + StoryPoints.SCALE);
        }
    }

    /** Only active Developers, Testers and DevOps Engineers who are members of this project can hold a task. */
    private User eligibleAssignee(Long projectId, Long userId) {
        User u = users.findById(userId).orElseThrow(() -> ApiException.badRequest("The selected assignee does not exist"));
        boolean ok = u.isEnabled() && RoleNames.MEMBER_ROLES.contains(u.getRole().getRoleName())
                && members.existsByProjectIdAndUserId(projectId, userId);
        if (!ok) {
            throw ApiException.badRequest("The assignee must be an active member of this project's team");
        }
        return u;
    }

    private static String clean(String text) {
        return text == null || text.isBlank() ? null : text.trim();
    }
}
