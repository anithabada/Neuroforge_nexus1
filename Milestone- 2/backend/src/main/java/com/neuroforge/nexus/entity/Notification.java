package com.neuroforge.nexus.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * One notification for one recipient. The unique (recipient, source event) pair is the last line of defence
 * against duplicate notifications when Kafka delivers the same event twice.
 */
@Entity
@Table(name = "notifications",
        uniqueConstraints = @UniqueConstraint(name = "uk_notification_event_recipient", columnNames = {"recipient_id", "source_event_id"}),
        indexes = @Index(name = "idx_notification_recipient", columnList = "recipient_id"))
@Getter @Setter @NoArgsConstructor
public class Notification {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "recipient_id", nullable = false)
    private User recipient;

    @Column(nullable = false, length = 40)
    private String type;

    @Column(nullable = false, length = 300)
    private String message;

    /** Plain id (not a foreign key) so notifications can be filtered by project access and cleaned up with the project. */
    @Column(name = "project_id")
    private Long projectId;

    @Column(name = "reference_id")
    private Long referenceId;

    @Column(name = "source_event_id", nullable = false, length = 36)
    private String sourceEventId;

    @Column(name = "is_seen", nullable = false)
    private boolean seen = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
