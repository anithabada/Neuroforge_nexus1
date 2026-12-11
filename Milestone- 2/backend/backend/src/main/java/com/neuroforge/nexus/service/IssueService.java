package com.neuroforge.nexus.service;

import com.neuroforge.nexus.dto.Dtos.PageResponse;
import com.neuroforge.nexus.dto.Dtos.UserDto;
import com.neuroforge.nexus.dto.IssueDtos.*;
import com.neuroforge.nexus.entity.Issue;
import com.neuroforge.nexus.entity.Project;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.event.EventMessage;
import com.neuroforge.nexus.exception.ApiException;
import com.neuroforge.nexus.kafka.OutboxService;
import com.neuroforge.nexus.repository.IssueRepository;
import com.neuroforge.nexus.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Project issues. Completely separate from tasks: reporting an issue never touches a task, a sprint or any
 * task permission. Anyone with access to a project (Admin: all, PM: own, others: member projects) can report and read.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class IssueService {
    private final IssueRepository issues;
    private final UserRepository users;
    private final ProjectAccessService access;
    private final OutboxService outbox;

    /** Saves the issue and, in the same transaction, the ISSUE_REPORTED outbox event. */
    public IssueDto report(User actor, IssueRequest r) {
        Project project = access.findProject(r.projectId());
        access.requireAccess(actor, project);

        String title = r.title() == null ? "" : r.title().trim();
        String description = r.description() == null ? "" : r.description().trim();
        if (title.isEmpty()) throw ApiException.badRequest("Issue title is required");
        if (description.isEmpty()) throw ApiException.badRequest("Please describe the issue");
        if (title.length() > Issue.TITLE_MAX) throw ApiException.badRequest("Issue title cannot exceed " + Issue.TITLE_MAX + " characters");
        if (description.length() > Issue.DESCRIPTION_MAX) throw ApiException.badRequest("Description cannot exceed " + Issue.DESCRIPTION_MAX + " characters");

        Issue i = new Issue();
        i.setProject(project);
        i.setReporter(users.findById(actor.getId()).orElseThrow(() -> ApiException.notFound("User not found")));
        i.setTitle(title);
        i.setDescription(description);
        i = issues.save(i);

        outbox.enqueue(EventMessage.forIssue(i, actor));
        return toDto(i);
    }

    @Transactional(readOnly = true)
    public PageResponse<IssueDto> list(User actor, Long projectId, String q, Pageable pageable) {
        if (projectId != null) {
            access.requireAccess(actor, access.findProject(projectId));
        }
        var page = issues.search(access.isAdmin(actor), actor.getId(), projectId == null ? 0L : projectId,
                q == null ? "" : q.trim(), pageable);
        return PageResponse.of(page.map(this::toDto));
    }

    @Transactional(readOnly = true)
    public IssueDto get(User actor, Long id) {
        Issue i = issues.findById(id).orElseThrow(() -> ApiException.notFound("Issue not found"));
        access.requireAccess(actor, i.getProject());
        return toDto(i);
    }

    private IssueDto toDto(Issue i) {
        return new IssueDto(i.getId(), i.getProject().getId(), i.getProject().getProjectName(), UserDto.from(i.getReporter()),
                i.getTitle(), i.getDescription(), i.getCreatedAt());
    }
}
