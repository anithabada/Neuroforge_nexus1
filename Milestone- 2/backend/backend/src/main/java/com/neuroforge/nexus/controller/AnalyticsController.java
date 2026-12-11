package com.neuroforge.nexus.controller;

import com.neuroforge.nexus.dto.AnalyticsDtos.*;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.service.AnalyticsService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Read-only statistics for every role, limited to the sprints and projects the caller can access. */
@RestController
@RequestMapping("/api/analytics")
@RequiredArgsConstructor
public class AnalyticsController {
    private final AnalyticsService service;

    @GetMapping("/overview")
    public OverviewDto overview(@AuthenticationPrincipal User actor) {
        return service.overview(actor);
    }

    @GetMapping("/sprints/{id}/progress")
    public SprintProgressDto progress(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.sprintProgress(actor, id);
    }

    @GetMapping("/sprints/{id}/burndown")
    public BurndownDto burndown(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.burndown(actor, id);
    }

    @GetMapping("/velocity")
    public VelocityDto velocity(@AuthenticationPrincipal User actor, @RequestParam Long projectId) {
        return service.velocity(actor, projectId);
    }
}
