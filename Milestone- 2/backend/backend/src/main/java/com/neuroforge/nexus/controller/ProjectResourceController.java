package com.neuroforge.nexus.controller;

import com.neuroforge.nexus.dto.Dtos.PageResponse;
import com.neuroforge.nexus.dto.IssueDtos.IssueDto;
import com.neuroforge.nexus.dto.SprintDtos.SprintDto;
import com.neuroforge.nexus.dto.TaskDtos.TaskDto;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.service.IssueService;
import com.neuroforge.nexus.service.SprintService;
import com.neuroforge.nexus.service.TaskService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Convenience routes under /api/projects/{projectId}. Every one checks access to that project first (403 otherwise). */
@RestController
@RequestMapping("/api/projects/{projectId}")
@RequiredArgsConstructor
public class ProjectResourceController {
    private final SprintService sprints;
    private final TaskService tasks;
    private final IssueService issues;

    @GetMapping("/sprints")
    public List<SprintDto> sprints(@AuthenticationPrincipal User actor, @PathVariable Long projectId) {
        return sprints.listForProject(actor, projectId);
    }

    @GetMapping("/tasks")
    public List<TaskDto> tasks(@AuthenticationPrincipal User actor, @PathVariable Long projectId) {
        return tasks.listForProject(actor, projectId);
    }

    @GetMapping("/issues")
    public PageResponse<IssueDto> issues(@AuthenticationPrincipal User actor, @PathVariable Long projectId,
                                         @RequestParam(defaultValue = "") String q,
                                         @RequestParam(defaultValue = "0") int page,
                                         @RequestParam(defaultValue = "20") int size) {
        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by(Sort.Direction.DESC, "createdAt"));
        return issues.list(actor, projectId, q, pageable);
    }
}
