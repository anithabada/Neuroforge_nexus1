package com.neuroforge.nexus.dto;

import java.time.LocalDateTime;

public final class NotificationDtos {
    private NotificationDtos() {}

    public record NotificationDto(Long id, String type, String message, Long projectId, Long referenceId,
                                  boolean seen, LocalDateTime createdAt) {}

    public record UnreadCountDto(long unread) {}

    public record EventLogDto(Long id, String eventId, String eventType, Long taskId, Long sprintId, Long projectId,
                              Long issueId, Long actorId, LocalDateTime occurredAt, LocalDateTime processedAt) {}
}
