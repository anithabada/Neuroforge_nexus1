package com.neuroforge.nexus.service;

import com.neuroforge.nexus.dto.Dtos.PageResponse;
import com.neuroforge.nexus.dto.NotificationDtos.*;
import com.neuroforge.nexus.entity.EventLog;
import com.neuroforge.nexus.entity.Notification;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.exception.ApiException;
import com.neuroforge.nexus.repository.EventLogRepository;
import com.neuroforge.nexus.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** A user only ever sees their own notifications, and only while they still have access to the notification's project. */
@Service
@RequiredArgsConstructor
@Transactional
public class NotificationService {
    private final NotificationRepository notifications;
    private final EventLogRepository eventLog;
    private final ProjectAccessService access;

    @Transactional(readOnly = true)
    public PageResponse<NotificationDto> list(User actor, boolean unreadOnly, Pageable pageable) {
        var page = notifications.findVisible(actor.getId(), access.isAdmin(actor), unreadOnly, pageable);
        return PageResponse.of(page.map(this::toDto));
    }

    @Transactional(readOnly = true)
    public UnreadCountDto unreadCount(User actor) {
        return new UnreadCountDto(notifications.countUnread(actor.getId(), access.isAdmin(actor)));
    }

    /** Another user's notification looks exactly like a missing one. */
    public NotificationDto markRead(User actor, Long id) {
        Notification n = notifications.findById(id)
                .filter(found -> found.getRecipient().getId().equals(actor.getId()))
                .orElseThrow(() -> ApiException.notFound("Notification not found"));
        n.setSeen(true);
        return toDto(notifications.save(n));
    }

    public void markAllRead(User actor) {
        notifications.markAllSeen(actor.getId());
    }

    /** Event audit log: Admin sees everything, a Project Manager sees events of the projects they manage. */
    @Transactional(readOnly = true)
    public PageResponse<EventLogDto> events(User actor, Long projectId, Pageable pageable) {
        if (projectId != null) {
            access.requireManage(actor, access.findProject(projectId));
        }
        var page = eventLog.search(access.isAdmin(actor), actor.getId(), projectId == null ? 0L : projectId, pageable);
        return PageResponse.of(page.map(this::toEventDto));
    }

    private NotificationDto toDto(Notification n) {
        return new NotificationDto(n.getId(), n.getType(), n.getMessage(), n.getProjectId(), n.getReferenceId(), n.isSeen(), n.getCreatedAt());
    }

    private EventLogDto toEventDto(EventLog e) {
        return new EventLogDto(e.getId(), e.getEventId(), e.getEventType(), e.getTaskId(), e.getSprintId(), e.getProjectId(),
                e.getIssueId(), e.getActorId(), e.getOccurredAt(), e.getProcessedAt());
    }
}
