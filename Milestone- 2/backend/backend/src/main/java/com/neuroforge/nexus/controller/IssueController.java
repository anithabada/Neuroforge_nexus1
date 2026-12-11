package com.neuroforge.nexus.controller;

import com.neuroforge.nexus.dto.Dtos.PageResponse;
import com.neuroforge.nexus.dto.IssueDtos.*;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.service.IssueService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Any of the five roles may report and read issues; IssueService restricts them to projects they can access. */
@RestController
@RequestMapping("/api/issues")
@RequiredArgsConstructor
public class IssueController {
    private final IssueService service;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public IssueDto report(@AuthenticationPrincipal User actor, @Valid @RequestBody IssueRequest request) {
        return service.report(actor, request);
    }

    @GetMapping
    public PageResponse<IssueDto> list(@AuthenticationPrincipal User actor,
                                       @RequestParam(required = false) Long projectId,
                                       @RequestParam(defaultValue = "") String q,
                                       @RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "20") int size) {
        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by(Sort.Direction.DESC, "createdAt"));
        return service.list(actor, projectId, q, pageable);
    }

    @GetMapping("/{id}")
    public IssueDto get(@AuthenticationPrincipal User actor, @PathVariable Long id) {
        return service.get(actor, id);
    }
}
