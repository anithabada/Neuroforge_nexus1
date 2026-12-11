package com.neuroforge.nexus.service;

import com.neuroforge.nexus.dto.Dtos.PageResponse;
import com.neuroforge.nexus.dto.SprintDtos.*;
import com.neuroforge.nexus.dto.TaskDtos.TaskDto;
import com.neuroforge.nexus.entity.*;
import com.neuroforge.nexus.event.EventMessage;
import com.neuroforge.nexus.exception.ApiException;
import com.neuroforge.nexus.kafka.OutboxService;
import com.neuroforge.nexus.repository.SprintRepository;
import com.neuroforge.nexus.repository.TaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

/**
 * Sprint rules:
 *  - Only an Admin or the owning Project Manager creates, edits, starts, completes or deletes sprints.
 *  - Lifecycle PLANNED -> ACTIVE -> COMPLETED, at most one ACTIVE sprint per project.
 *  - A sprint that has tasks can never be deleted: move or delete its tasks first.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class SprintService {
    private final SprintRepository sprints;
    private final TaskRepository tasks;
    private final ProjectAccessService access;
    private final TaskService taskService;
    private final OutboxService outbox;

    // ---------- queries ----------

    @Transactional(readOnly = true)
    public PageResponse<SprintDto> list(User actor, Long projectId, SprintStatus status, Pageable pageable) {
        if (projectId != null) {
            access.requireAccess(actor, access.findProject(projectId));
        }
        boolean filter = status != null;
        var page = sprints.search(access.isAdmin(actor), actor.getId(), projectId == null ? 0L : projectId,
                filter, filter ? status : SprintStatus.PLANNED, pageable);
        return PageResponse.of(page.map(s -> toDto(s, actor)));
    }

    @Transactional(readOnly = true)
    public List<SprintDto> listForProject(User actor, Long projectId) {
        access.requireAccess(actor, access.findProject(projectId));
        return sprints.findByProjectId(projectId).stream()
                .sorted((a, b) -> a.getStartDate().compareTo(b.getStartDate()))
                .map(s -> toDto(s, actor)).toList();
    }

    @Transactional(readOnly = true)
    public SprintDto get(User actor, Long id) {
        Sprint s = find(id);
        access.requireAccess(actor, s.getProject());
        return toDto(s, actor);
    }

    @Transactional(readOnly = true)
    public List<TaskDto> tasksOf(User actor, Long id) {
        Sprint s = find(id);
        access.requireAccess(actor, s.getProject());
        return taskService.listBySprint(actor, s);
    }

    // ---------- commands ----------

    public SprintDto create(User actor, SprintRequest r) {
        Project project = access.findProject(r.projectId());
        access.requireManage(actor, project);
        validateDates(r.startDate(), r.endDate());
        Sprint s = new Sprint();
        s.setProject(project);
        s.setName(r.name().trim());
        s.setGoal(r.goal().trim());
        s.setStartDate(r.startDate());
        s.setEndDate(r.endDate());
        s.setStatus(SprintStatus.PLANNED);
        return toDto(sprints.save(s), actor);
    }

    public SprintDto update(User actor, Long id, SprintUpdateRequest r) {
        Sprint s = find(id);
        access.requireManage(actor, s.getProject());
        if (s.getStatus() == SprintStatus.COMPLETED) {
            throw ApiException.conflict("A completed sprint cannot be edited");
        }
        validateDates(r.startDate(), r.endDate());
        s.setName(r.name().trim());
        s.setGoal(r.goal().trim());
        s.setStartDate(r.startDate());
        s.setEndDate(r.endDate());
        return toDto(sprints.save(s), actor);
    }

    public SprintDto start(User actor, Long id) {
        Sprint s = find(id);
        access.requireManage(actor, s.getProject());
        if (s.getStatus() != SprintStatus.PLANNED) {
            throw ApiException.conflict("Only a planned sprint can be started");
        }
        if (sprints.existsByProjectIdAndStatus(s.getProject().getId(), SprintStatus.ACTIVE)) {
            throw ApiException.conflict("This project already has an active sprint. Complete it before starting another");
        }
        s.setStatus(SprintStatus.ACTIVE);
        return toDto(sprints.save(s), actor);
    }

    /** Unfinished tasks stay in the completed sprint; the Project Manager can see them in its progress report. */
    public SprintDto complete(User actor, Long id) {
        Sprint s = find(id);
        access.requireManage(actor, s.getProject());
        if (s.getStatus() != SprintStatus.ACTIVE) {
            throw ApiException.conflict("Only an active sprint can be completed");
        }
        s.setStatus(SprintStatus.COMPLETED);
        s = sprints.save(s);
        outbox.enqueue(EventMessage.forSprint(EventType.SPRINT_COMPLETED, s, actor));
        return toDto(s, actor);
    }

    public void delete(User actor, Long id) {
        Sprint s = find(id);
        access.requireManage(actor, s.getProject());
        if (s.getStatus() != SprintStatus.PLANNED) {
            throw ApiException.conflict("Only a planned sprint can be deleted");
        }
        long count = tasks.countBySprintId(id);
        if (count > 0) {
            throw ApiException.conflict("This sprint still contains " + count + " task(s). Move them to another sprint or delete them first");
        }
        sprints.delete(s);
    }

    // ---------- helpers ----------

    SprintDto toDto(Sprint s, User actor) {
        SprintStats st = SprintStats.of(tasks.findBySprintId(s.getId()));
        return new SprintDto(s.getId(), s.getProject().getId(), s.getProject().getProjectName(), s.getName(), s.getGoal(),
                s.getStatus(), s.getStartDate(), s.getEndDate(), st.total(), st.done(), st.totalPoints(), st.donePoints(),
                st.progressPercent(), access.canManage(actor, s.getProject()), s.getCreatedAt(), s.getUpdatedAt());
    }

    private Sprint find(Long id) {
        return sprints.findById(id).orElseThrow(() -> ApiException.notFound("Sprint not found"));
    }

    private void validateDates(LocalDate start, LocalDate end) {
        if (end.isBefore(start)) {
            throw ApiException.badRequest("The sprint end date cannot be before the start date");
        }
    }
}
