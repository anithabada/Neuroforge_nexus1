package com.neuroforge.nexus.event;

import com.neuroforge.nexus.entity.*;

import java.time.Instant;
import java.util.UUID;

/**
 * The JSON message published to Kafka. One envelope for every event type: fields that do not apply are null.
 * It carries ids only (never descriptions or personal data); the consumer reads current details from the database.
 */
public record EventMessage(String eventId, EventType eventType, Long taskId, Long sprintId, Long projectId, Long issueId,
                           Long actorId, Long assigneeId, TaskStatus fromStatus, TaskStatus toStatus, String source,
                           Instant occurredAt) {

    public static EventMessage forTask(EventType type, Task t, User actor, TaskStatus from, TaskStatus to, String source) {
        return new EventMessage(UUID.randomUUID().toString(), type, t.getId(), t.getSprint().getId(), t.getProject().getId(), null,
                actor.getId(), t.getAssignee() == null ? null : t.getAssignee().getId(), from, to, source, Instant.now());
    }

    public static EventMessage forSprint(EventType type, Sprint s, User actor) {
        return new EventMessage(UUID.randomUUID().toString(), type, null, s.getId(), s.getProject().getId(), null,
                actor.getId(), null, null, null, null, Instant.now());
    }

    public static EventMessage forIssue(Issue i, User reporter) {
        return new EventMessage(UUID.randomUUID().toString(), EventType.ISSUE_REPORTED, null, null, i.getProject().getId(), i.getId(),
                reporter.getId(), null, null, null, null, Instant.now());
    }

    /** Messages of one entity share a key so Kafka keeps them in order. */
    public String partitionKey() {
        if (taskId != null) return "task-" + taskId;
        if (issueId != null) return "project-" + projectId;
        return "sprint-" + sprintId;
    }
}
