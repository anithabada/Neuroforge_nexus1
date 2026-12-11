package com.neuroforge.nexus.service;

import com.neuroforge.nexus.dto.AnalyticsDtos.*;
import com.neuroforge.nexus.entity.*;
import com.neuroforge.nexus.exception.ApiException;
import com.neuroforge.nexus.repository.SprintRepository;
import com.neuroforge.nexus.repository.TaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/** All figures are calculated from real sprint and task rows. Nothing here is hard-coded or sample data. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AnalyticsService {
    private static final int MAX_BURNDOWN_DAYS = 120;

    private final SprintRepository sprints;
    private final TaskRepository tasks;
    private final ProjectAccessService access;

    /** Totals across every sprint and task the caller can see. */
    public OverviewDto overview(User actor) {
        List<Sprint> visibleSprints = sprints.search(access.isAdmin(actor), actor.getId(), 0L, false, SprintStatus.PLANNED, Pageable.unpaged()).getContent();
        List<Task> visibleTasks = tasks.search(access.isAdmin(actor), actor.getId(), 0L, 0L, 0L,
                false, TaskStatus.TODO, false, Priority.LOW, "", Pageable.unpaged()).getContent();

        int planned = 0, active = 0, completed = 0;
        for (Sprint s : visibleSprints) {
            switch (s.getStatus()) {
                case PLANNED -> planned++;
                case ACTIVE -> active++;
                case COMPLETED -> completed++;
            }
        }
        SprintStats all = SprintStats.of(visibleTasks);
        Map<Long, List<Task>> bySprint = visibleTasks.stream().collect(Collectors.groupingBy(t -> t.getSprint().getId()));
        List<Integer> completedSprintPoints = new ArrayList<>();
        for (Sprint s : visibleSprints) {
            if (s.getStatus() == SprintStatus.COMPLETED) {
                completedSprintPoints.add(SprintStats.of(bySprint.getOrDefault(s.getId(), List.of())).donePoints());
            }
        }
        return new OverviewDto(visibleSprints.size(), planned, active, completed, all.total(), all.todo(), all.inProgress(),
                all.done(), all.totalPoints(), all.donePoints(), all.progressPercent(), average(completedSprintPoints));
    }

    public SprintProgressDto sprintProgress(User actor, Long sprintId) {
        Sprint s = findAccessible(actor, sprintId);
        SprintStats st = SprintStats.of(tasks.findBySprintId(sprintId));
        return new SprintProgressDto(s.getId(), s.getName(), s.getStatus(), st.total(), st.todo(), st.inProgress(), st.done(),
                st.pending(), st.totalPoints(), st.donePoints(), st.progressPercent(), st.donePoints());
    }

    /** Completed points per sprint of one project, plus the average. */
    public VelocityDto velocity(User actor, Long projectId) {
        Project p = access.findProject(projectId);
        access.requireAccess(actor, p);
        List<VelocityPointDto> points = new ArrayList<>();
        List<Integer> done = new ArrayList<>();
        for (Sprint s : sprints.findByProjectIdAndStatusOrderByEndDateAsc(projectId, SprintStatus.COMPLETED)) {
            SprintStats st = SprintStats.of(tasks.findBySprintId(s.getId()));
            points.add(new VelocityPointDto(s.getId(), s.getName(), st.totalPoints(), st.donePoints()));
            done.add(st.donePoints());
        }
        return new VelocityDto(projectId, points, average(done));
    }

    /**
     * Remaining story points per day against an ideal straight line. The actual line is built from each task's
     * completion timestamp, so it only reflects work finished since completion times started being recorded and
     * never invents history. Points added to the sprint later are counted as if they were there from the start.
     */
    public BurndownDto burndown(User actor, Long sprintId) {
        Sprint s = findAccessible(actor, sprintId);
        List<Task> sprintTasks = tasks.findBySprintId(sprintId);
        int total = SprintStats.of(sprintTasks).totalPoints();

        LocalDate start = s.getStartDate();
        LocalDate end = s.getEndDate();
        long days = Math.min(ChronoUnit.DAYS.between(start, end) + 1, MAX_BURNDOWN_DAYS);
        Map<LocalDate, Integer> doneByDay = new HashMap<>();
        int doneBeforeStart = 0;
        for (Task t : sprintTasks) {
            if (t.getStatus() == TaskStatus.DONE && t.getCompletedAt() != null) {
                LocalDate d = t.getCompletedAt().toLocalDate();
                if (d.isBefore(start)) {
                    doneBeforeStart += t.getStoryPoints();
                } else {
                    doneByDay.merge(d, t.getStoryPoints(), Integer::sum);
                }
            }
        }
        LocalDate today = LocalDate.now();
        List<BurndownPointDto> points = new ArrayList<>();
        int cumulative = doneBeforeStart;
        for (int i = 0; i < days; i++) {
            LocalDate day = start.plusDays(i);
            cumulative += doneByDay.getOrDefault(day, 0);
            double ideal = days == 1 ? 0 : round(total * (1 - i / (double) (days - 1)));
            Double actual = day.isAfter(today) ? null : (double) (total - cumulative);
            points.add(new BurndownPointDto(day, ideal, actual));
        }
        String note = total == 0
                ? "This sprint has no story points yet, so there is nothing to burn down."
                : "Remaining points are based on task completion times; scope added after the sprint started is not tracked.";
        return new BurndownDto(s.getId(), s.getName(), start, end, total, points, note);
    }

    // ---------- helpers ----------

    private Sprint findAccessible(User actor, Long sprintId) {
        Sprint s = sprints.findById(sprintId).orElseThrow(() -> ApiException.notFound("Sprint not found"));
        access.requireAccess(actor, s.getProject());
        return s;
    }

    private static double average(List<Integer> values) {
        if (values.isEmpty()) return 0;
        return round(values.stream().mapToInt(Integer::intValue).sum() / (double) values.size());
    }

    private static double round(double v) {
        return Math.round(v * 100.0) / 100.0;
    }
}
