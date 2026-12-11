package com.neuroforge.nexus.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neuroforge.nexus.entity.*;
import com.neuroforge.nexus.event.EventMessage;
import com.neuroforge.nexus.repository.*;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * What happens when an event arrives from Kafka. Runs in ONE transaction and is idempotent:
 *  1. the event is written to event_log (unique event_id) - if it already exists the event is a duplicate and ignored;
 *  2. notifications are created, protected by a unique (recipient, source event) constraint.
 * Kafka delivers at-least-once and the outbox may resend, so duplicates are normal and must be harmless.
 * It is independent of Kafka itself, which is what makes it directly testable.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class EventProcessingService {
    private static final Logger log = LoggerFactory.getLogger(EventProcessingService.class);

    private final EventLogRepository eventLog;
    private final NotificationRepository notifications;
    private final TaskRepository tasks;
    private final SprintRepository sprints;
    private final IssueRepository issues;
    private final ProjectRepository projects;
    private final ProjectMemberRepository members;
    private final UserRepository users;
    private final ObjectMapper mapper;

    /** @return true if the event was processed, false if it was a duplicate. */
    public boolean process(EventMessage m) {
        if (eventLog.existsByEventId(m.eventId())) {
            log.info("Ignoring duplicate event {} ({})", m.eventId(), m.eventType());
            return false;
        }
        EventLog row = new EventLog();
        row.setEventId(m.eventId());
        row.setEventType(m.eventType().name());
        row.setTaskId(m.taskId());
        row.setSprintId(m.sprintId());
        row.setProjectId(m.projectId());
        row.setIssueId(m.issueId());
        row.setActorId(m.actorId());
        row.setOccurredAt(LocalDateTime.ofInstant(m.occurredAt(), ZoneId.systemDefault()));
        row.setProcessedAt(LocalDateTime.now());
        try {
            row.setPayload(mapper.writeValueAsString(m));
        } catch (JsonProcessingException e) {
            row.setPayload(null);
        }
        eventLog.save(row);

        switch (m.eventType()) {
            case TASK_ASSIGNED -> notifyAssignee(m);
            case TASK_COMPLETED -> notifyTaskCompleted(m);
            case SPRINT_COMPLETED -> notifySprintCompleted(m);
            case ISSUE_REPORTED -> notifyIssueReported(m);
            default -> { /* TASK_CREATED, TASK_UPDATED and TASK_STATUS_CHANGED are recorded in the log only */ }
        }
        return true;
    }

    private void notifyAssignee(EventMessage m) {
        Task task = tasks.findById(m.taskId()).orElse(null);
        User assignee = m.assigneeId() == null ? null : users.findById(m.assigneeId()).orElse(null);
        if (task == null || assignee == null || !assignee.isEnabled() || assignee.getId().equals(m.actorId())) {
            return;
        }
        createNotification(assignee, "TASK_ASSIGNED", "You were assigned: " + task.getTitle(), m.projectId(), task.getId(), m.eventId());
    }

    private void notifyTaskCompleted(EventMessage m) {
        Task task = tasks.findById(m.taskId()).orElse(null);
        if (task == null) return;
        User manager = task.getProject().getManager();
        if (manager.isEnabled() && !manager.getId().equals(m.actorId())) {
            createNotification(manager, "TASK_COMPLETED", actorName(m) + " completed: " + task.getTitle(), m.projectId(), task.getId(), m.eventId());
        }
    }

    private void notifySprintCompleted(EventMessage m) {
        Sprint sprint = sprints.findById(m.sprintId()).orElse(null);
        if (sprint == null) return;
        for (User u : participants(m.projectId())) {
            if (!u.getId().equals(m.actorId())) {
                createNotification(u, "SPRINT_COMPLETED", "Sprint completed: " + sprint.getName(), m.projectId(), sprint.getId(), m.eventId());
            }
        }
    }

    /** Every member of the issue's project (the Project Manager and the team) except the reporter. Nobody else. */
    private void notifyIssueReported(EventMessage m) {
        Issue issue = issues.findById(m.issueId()).orElse(null);
        if (issue == null) return;
        String text = issue.getReporter().getFullName() + " reported an issue: " + issue.getTitle();
        for (User u : participants(m.projectId())) {
            if (!u.getId().equals(m.actorId())) {
                createNotification(u, "ISSUE_REPORTED", text, m.projectId(), issue.getId(), m.eventId());
            }
        }
    }

    /** The project's manager plus its current team members, active accounts only. */
    List<User> participants(Long projectId) {
        Map<Long, User> byId = new LinkedHashMap<>();
        projects.findById(projectId).ifPresent(p -> byId.put(p.getManager().getId(), p.getManager()));
        for (ProjectMember pm : members.findByProjectId(projectId)) {
            byId.put(pm.getUser().getId(), pm.getUser());
        }
        List<User> result = new ArrayList<>();
        for (User u : byId.values()) {
            if (u.isEnabled()) result.add(u);
        }
        return result;
    }

    private void createNotification(User recipient, String type, String message, Long projectId, Long referenceId, String eventId) {
        if (notifications.existsByRecipientIdAndSourceEventId(recipient.getId(), eventId)) {
            return;
        }
        Notification n = new Notification();
        n.setRecipient(recipient);
        n.setType(type);
        n.setMessage(message.length() > 300 ? message.substring(0, 297) + "..." : message);
        n.setProjectId(projectId);
        n.setReferenceId(referenceId);
        n.setSourceEventId(eventId);
        notifications.save(n);
    }

    private String actorName(EventMessage m) {
        return m.actorId() == null ? "Someone" : users.findById(m.actorId()).map(User::getFullName).orElse("Someone");
    }
}
