package com.neuroforge.nexus.controller;

import com.neuroforge.nexus.dto.Dtos.PageResponse;
import com.neuroforge.nexus.dto.NotificationDtos.*;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class NotificationController {
    private final NotificationService service;

    @GetMapping("/notifications")
    public PageResponse<NotificationDto> list(@AuthenticationPrincipal User actor,
                                              @RequestParam(defaultValue = "false") boolean unreadOnly,
                                              @RequestParam(defaultValue = "0") int page,
                                              @RequestParam(defaultValue = "20") int size) {
        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by(Sort.Direction.DESC, "createdAt"));
        return service.list(actor, unreadOnly, pageable);
    }

    @GetMapping("/notifications/unread-count")
    public UnreadCountDto unreadCount(@AuthenticationPrincipal User actor) {
        return service.unreadCount(actor);
    }

    @PatchMapping("/notifications/{id}/read")
    public NotificationDto markRead(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.markRead(actor, id);
    }

    @PostMapping("/notifications/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markAllRead(@AuthenticationPrincipal User actor) {
        service.markAllRead(actor);
    }

    /** Event audit log written by the Kafka consumer. Admin: all. Project Manager: own projects. */
    @GetMapping("/events")
    @PreAuthorize("hasAnyRole('ADMIN','PROJECT_MANAGER')")
    public PageResponse<EventLogDto> events(@AuthenticationPrincipal User actor,
                                            @RequestParam(required = false) Long projectId,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "20") int size) {
        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by(Sort.Direction.DESC, "id"));
        return service.events(actor, projectId, pageable);
    }
}
