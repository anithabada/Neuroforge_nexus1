package com.neuroforge.nexus.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** Audit trail of every event the consumer processed. The unique event_id is what makes processing idempotent. */
@Entity
@Table(name = "event_log",
        uniqueConstraints = @UniqueConstraint(name = "uk_event_log_event_id", columnNames = "event_id"),
        indexes = @Index(name = "idx_event_log_project", columnList = "project_id"))
@Getter @Setter @NoArgsConstructor
public class EventLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_id", nullable = false, length = 36)
    private String eventId;

    @Column(name = "event_type", nullable = false, length = 40)
    private String eventType;

    @Column(name = "task_id")
    private Long taskId;

    @Column(name = "sprint_id")
    private Long sprintId;

    @Column(name = "project_id")
    private Long projectId;

    @Column(name = "issue_id")
    private Long issueId;

    @Column(name = "actor_id")
    private Long actorId;

    @Column(columnDefinition = "TEXT")
    private String payload;

    @Column(name = "occurred_at", nullable = false)
    private LocalDateTime occurredAt;

    @Column(name = "processed_at", nullable = false)
    private LocalDateTime processedAt;
}
