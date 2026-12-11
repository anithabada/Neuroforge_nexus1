package com.neuroforge.nexus.controller;

import com.neuroforge.nexus.dto.Dtos.DashboardDto;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {
    private final DashboardService service;

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public DashboardDto admin() { return service.admin(); }

    @GetMapping("/manager")
    @PreAuthorize("hasRole('PROJECT_MANAGER')")
    public DashboardDto manager(@AuthenticationPrincipal User actor) { return service.manager(actor); }

    @GetMapping("/developer")
    @PreAuthorize("hasRole('DEVELOPER')")
    public DashboardDto developer(@AuthenticationPrincipal User actor) { return service.member(actor); }

    @GetMapping("/tester")
    @PreAuthorize("hasRole('TESTER')")
    public DashboardDto tester(@AuthenticationPrincipal User actor) { return service.member(actor); }

    @GetMapping("/devops")
    @PreAuthorize("hasRole('DEVOPS_ENGINEER')")
    public DashboardDto devops(@AuthenticationPrincipal User actor) { return service.member(actor); }
}
