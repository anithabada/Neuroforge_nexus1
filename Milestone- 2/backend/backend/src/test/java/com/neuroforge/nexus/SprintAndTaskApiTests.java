package com.neuroforge.nexus;

import com.neuroforge.nexus.repository.OutboxRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Milestone 2 backend tests: sprint lifecycle, task assignment, status transitions, comments, analytics,
 * RBAC for all five roles and project isolation. Kafka is switched off here (see application-test.properties).
 */
class SprintAndTaskApiTests extends ApiTestSupport {

    @Autowired OutboxRepository outbox;

    private String pm2Token() throws Exception {
        ensureUser(PM2, "ROLE_PROJECT_MANAGER");
        return login(PM2, USER_PASSWORD);
    }

    // =====================================================================================================
    // Sprint lifecycle
    // =====================================================================================================

    @Test
    void sprintLifecycleFollowsTheRules() throws Exception {
        Fixture f = fixture("Sprint Lifecycle Project");          // Sprint A is ACTIVE
        String pm = demoToken(PM);

        long b = newSprint(f.projectId(), "Sprint B", false);
        postAs("/api/sprints/" + b + "/start", pm, null).andExpect(status().isConflict());      // one ACTIVE sprint per project

        postAs("/api/sprints/" + f.sprintId() + "/complete", pm, null)
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("COMPLETED"));
        postAs("/api/sprints/" + f.sprintId() + "/complete", pm, null).andExpect(status().isConflict());
        postAs("/api/sprints/" + b + "/start", pm, null)
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ACTIVE"));

        putAs("/api/sprints/" + f.sprintId(), pm, obj("name", "Renamed", "goal", "g", "startDate", "2026-12-01", "endDate", "2026-12-14"))
                .andExpect(status().isConflict());                                                // completed sprints are closed
        getAs("/api/sprints/completed?projectId=" + f.projectId(), pm)
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
        getAs("/api/sprints/active?projectId=" + f.projectId(), pm)
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void sprintDatesAreValidated() throws Exception {
        Fixture f = fixture("Sprint Dates Project");
        String pm = demoToken(PM);
        postAs("/api/sprints", pm, obj("projectId", f.projectId(), "name", "Backwards", "goal", "g",
                "startDate", "2026-12-10", "endDate", "2026-12-01")).andExpect(status().isBadRequest());
        postAs("/api/sprints", pm, obj("projectId", f.projectId(), "name", "", "goal", "g",
                "startDate", "2026-12-01", "endDate", "2026-12-02")).andExpect(status().isBadRequest());
        postAs("/api/sprints", pm, obj("projectId", 999999, "name", "Ghost", "goal", "g",
                "startDate", "2026-12-01", "endDate", "2026-12-02")).andExpect(status().isNotFound());
    }

    @Test
    void sprintWithTasksCannotBeDeletedUntilTasksAreMoved() throws Exception {
        Fixture f = fixture("Sprint Delete Project");
        String pm = demoToken(PM);
        long planned = newSprint(f.projectId(), "Planned", false);
        long other = newSprint(f.projectId(), "Other planned", false);
        long task = newTask(planned, "Blocker", 3, null);

        deleteAs("/api/sprints/" + planned, pm).andExpect(status().isConflict());                // has a task
        deleteAs("/api/sprints/" + f.sprintId(), pm).andExpect(status().isConflict());           // ACTIVE

        putAs("/api/tasks/" + task, pm, obj("sprintId", other, "title", "Blocker", "description", "d", "type", "FEATURE",
                "priority", "MEDIUM", "storyPoints", 3, "dueDate", null)).andExpect(status().isOk());   // move it out
        deleteAs("/api/sprints/" + planned, pm).andExpect(status().isNoContent());
        getAs("/api/sprints/" + planned, pm).andExpect(status().isNotFound());
    }

    @Test
    void onlyAdminAndOwningProjectManagerManageSprints() throws Exception {
        Fixture f = fixture("Sprint RBAC Project");
        Object body = obj("projectId", f.projectId(), "name", "Nope", "goal", "g", "startDate", "2026-12-01", "endDate", "2026-12-02");
        for (String email : List.of(DEV, TESTER, DEVOPS, DEV2)) {
            String t = demoToken(email);
            postAs("/api/sprints", t, body).andExpect(status().isForbidden());
            postAs("/api/sprints/" + f.sprintId() + "/complete", t, null).andExpect(status().isForbidden());
            deleteAs("/api/sprints/" + f.sprintId(), t).andExpect(status().isForbidden());
        }
        String pm2 = pm2Token();                                       // another Project Manager, other projects only
        postAs("/api/sprints", pm2, body).andExpect(status().isForbidden());
        postAs("/api/sprints/" + f.sprintId() + "/complete", pm2, null).andExpect(status().isForbidden());

        postAs("/api/sprints", demoToken(ADMIN), body).andExpect(status().isCreated());           // Admin: any project
    }

    // =====================================================================================================
    // Tasks: creation, assignment, five-role permissions
    // =====================================================================================================

    @Test
    void projectManagerCreatesAndAssignsTasksWithinTheTeam() throws Exception {
        Fixture f = fixture("Task Assign Project");
        String pm = demoToken(PM);

        long task = idOf(postAs("/api/tasks", pm, taskBody(f.sprintId(), "Login page", "FEATURE", 5, f.devId()))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.status").value("TODO"))
                .andExpect(jsonPath("$.storyPoints").value(5)).andExpect(jsonPath("$.assignee.email").value(DEV)));

        // assignee must be an active member of THIS project
        postAs("/api/tasks", pm, taskBody(f.sprintId(), "Bad assignee", "FEATURE", 2, f.dev2Id())).andExpect(status().isBadRequest());
        patchAs("/api/tasks/" + task + "/assignee", pm, obj("assigneeId", f.dev2Id())).andExpect(status().isBadRequest());

        patchAs("/api/tasks/" + task + "/assignee", pm, obj("assigneeId", f.testerId()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.assignee.email").value(TESTER));
        patchAs("/api/tasks/" + task + "/assignee", pm, obj("assigneeId", null))
                .andExpect(status().isOk()).andExpect(jsonPath("$.assignee").isEmpty());
    }

    @Test
    void developerAndDevopsCannotCreateTasksAndTesterCanOnlyReportBugs() throws Exception {
        Fixture f = fixture("Task Create RBAC Project");
        String dev = demoToken(DEV), devops = demoToken(DEVOPS), tester = demoToken(TESTER);

        postAs("/api/tasks", dev, taskBody(f.sprintId(), "x", "FEATURE", 1, null)).andExpect(status().isForbidden());
        postAs("/api/tasks", devops, taskBody(f.sprintId(), "x", "DEVOPS", 1, null)).andExpect(status().isForbidden());

        postAs("/api/tasks", tester, taskBody(f.sprintId(), "A feature", "FEATURE", 1, null)).andExpect(status().isForbidden());
        postAs("/api/tasks", tester, taskBody(f.sprintId(), "Bug with owner", "BUG", 0, f.devId())).andExpect(status().isForbidden());
        postAs("/api/tasks", tester, taskBody(f.sprintId(), "Login fails", "BUG", 0, null))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.type").value("BUG"))
                .andExpect(jsonPath("$.status").value("TODO")).andExpect(jsonPath("$.assignee").isEmpty());

        // outsiders: a Tester or Project Manager who does not belong to the project
        ensureUser("tester.outsider@example.com", "ROLE_TESTER");
        postAs("/api/tasks", login("tester.outsider@example.com", USER_PASSWORD), taskBody(f.sprintId(), "Sneaky bug", "BUG", 0, null))
                .andExpect(status().isForbidden());
        postAs("/api/tasks", pm2Token(), taskBody(f.sprintId(), "x", "FEATURE", 1, null)).andExpect(status().isForbidden());

        postAs("/api/tasks", demoToken(ADMIN), taskBody(f.sprintId(), "Admin task", "FEATURE", 2, null)).andExpect(status().isCreated());
    }

    @Test
    void storyPointsMustBeOnTheAgreedScale() throws Exception {
        Fixture f = fixture("Story Points Project");
        String pm = demoToken(PM);
        for (int ok : new int[]{0, 1, 2, 3, 5, 8, 13}) {
            postAs("/api/tasks", pm, taskBody(f.sprintId(), "Points " + ok, "FEATURE", ok, null))
                    .andExpect(status().isCreated()).andExpect(jsonPath("$.storyPoints").value(ok));
        }
        for (int bad : new int[]{4, 6, 7, 9, 14, -1}) {
            postAs("/api/tasks", pm, taskBody(f.sprintId(), "Bad " + bad, "FEATURE", bad, null)).andExpect(status().isBadRequest());
        }
        postAs("/api/tasks", pm, taskBody(f.sprintId(), "No points", "FEATURE", null, null)).andExpect(status().isBadRequest());
    }

    @Test
    void editEndpointNeverChangesStatusAndIsClosedToOtherRoles() throws Exception {
        Fixture f = fixture("Task Edit Project");
        String pm = demoToken(PM);
        long task = newTask(f.sprintId(), "Original", 3, null);
        Object edit = obj("sprintId", f.sprintId(), "title", "Renamed", "description", "d", "type", "FEATURE", "priority", "HIGH",
                "storyPoints", 5, "dueDate", null, "status", "DONE", "assigneeId", f.devId());   // status/assignee are ignored

        putAs("/api/tasks/" + task, pm, edit).andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Renamed")).andExpect(jsonPath("$.priority").value("HIGH"))
                .andExpect(jsonPath("$.status").value("TODO")).andExpect(jsonPath("$.assignee").isEmpty());

        for (String email : List.of(DEV, TESTER, DEVOPS)) {
            putAs("/api/tasks/" + task, demoToken(email), edit).andExpect(status().isForbidden());
            deleteAs("/api/tasks/" + task, demoToken(email)).andExpect(status().isForbidden());
            patchAs("/api/tasks/" + task + "/assignee", demoToken(email), obj("assigneeId", f.devId())).andExpect(status().isForbidden());
        }
    }

    // =====================================================================================================
    // Status transitions
    // =====================================================================================================

    @Test
    void developerMovesOnlyOwnTasksThroughTheStatuses() throws Exception {
        Fixture f = fixture("Status Dev Project");
        String dev = demoToken(DEV);
        long mine = newTask(f.sprintId(), "My task", 3, f.devId());
        long theirs = newTask(f.sprintId(), "Tester task", 2, f.testerId());

        patchAs("/api/tasks/" + mine + "/status", dev, obj("status", "IN_PROGRESS", "source", "BOARD"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("IN_PROGRESS")).andExpect(jsonPath("$.completedAt").isEmpty());
        patchAs("/api/tasks/" + mine + "/status", dev, obj("status", "DONE", "source", "BOARD"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DONE")).andExpect(jsonPath("$.completedAt").isNotEmpty());
        patchAs("/api/tasks/" + mine + "/status", dev, obj("status", "IN_PROGRESS", "source", "FORM"))      // reopened
                .andExpect(status().isOk()).andExpect(jsonPath("$.completedAt").isEmpty());

        patchAs("/api/tasks/" + theirs + "/status", dev, obj("status", "IN_PROGRESS")).andExpect(status().isForbidden());
        patchAs("/api/tasks/" + mine + "/status", dev, obj("status", "NOT_A_STATUS")).andExpect(status().isBadRequest());
        patchAs("/api/tasks/" + mine + "/status", dev, obj("status", "DONE", "expectedVersion", 9999)).andExpect(status().isConflict());
    }

    @Test
    void testerAndDevopsCanNeverChangeTaskStatus() throws Exception {
        Fixture f = fixture("Status Blocked Project");
        long testingTask = newTask(f.sprintId(), "Testing task", 2, f.testerId());
        long opsTask = newTask(f.sprintId(), "Ops task", 2, f.devopsId());
        String tester = demoToken(TESTER), devops = demoToken(DEVOPS);

        // even for tasks assigned to them, and on every status
        for (String status : List.of("TODO", "IN_PROGRESS", "DONE")) {
            patchAs("/api/tasks/" + testingTask + "/status", tester, obj("status", status, "source", "BOARD")).andExpect(status().isForbidden());
            patchAs("/api/tasks/" + opsTask + "/status", devops, obj("status", status, "source", "FORM")).andExpect(status().isForbidden());
        }
        // and not for each other's tasks either
        patchAs("/api/tasks/" + opsTask + "/status", tester, obj("status", "DONE")).andExpect(status().isForbidden());
        getAs("/api/tasks/" + testingTask, demoToken(PM)).andExpect(jsonPath("$.status").value("TODO"));
        getAs("/api/tasks/" + opsTask, demoToken(PM)).andExpect(jsonPath("$.status").value("TODO"));

        // the API tells the UI not to offer the move
        getAs("/api/tasks/" + testingTask, tester).andExpect(status().isOk()).andExpect(jsonPath("$.canChangeStatus").value(false));
        getAs("/api/tasks/" + opsTask, devops).andExpect(status().isOk()).andExpect(jsonPath("$.canChangeStatus").value(false));
    }

    @Test
    void projectManagerAndAdminManageStatusesButOnlyInTheirScope() throws Exception {
        Fixture f = fixture("Status Manager Project");
        long task = newTask(f.sprintId(), "Managed", 3, f.devId());

        patchAs("/api/tasks/" + task + "/status", demoToken(PM), obj("status", "IN_PROGRESS")).andExpect(status().isOk());
        patchAs("/api/tasks/" + task + "/status", demoToken(ADMIN), obj("status", "DONE")).andExpect(status().isOk());
        patchAs("/api/tasks/" + task + "/status", pm2Token(), obj("status", "TODO")).andExpect(status().isForbidden());   // other PM
        patchAs("/api/tasks/" + task + "/status", demoToken(DEV2), obj("status", "TODO")).andExpect(status().isForbidden()); // non-member dev
    }

    @Test
    void completedSprintFreezesItsTasks() throws Exception {
        Fixture f = fixture("Frozen Sprint Project");
        String pm = demoToken(PM);
        long task = newTask(f.sprintId(), "Frozen", 2, f.devId());
        postAs("/api/sprints/" + f.sprintId() + "/complete", pm, null).andExpect(status().isOk());

        patchAs("/api/tasks/" + task + "/status", pm, obj("status", "DONE")).andExpect(status().isConflict());
        postAs("/api/tasks", pm, taskBody(f.sprintId(), "Late task", "FEATURE", 1, null)).andExpect(status().isConflict());
        deleteAs("/api/tasks/" + task, pm).andExpect(status().isConflict());
        getAs("/api/tasks/" + task, demoToken(DEV)).andExpect(jsonPath("$.canChangeStatus").value(false));
    }

    // =====================================================================================================
    // Comments (all five roles, only inside their projects, no status rights)
    // =====================================================================================================

    @Test
    void everyRoleCanCommentInsideItsProjectButNotOutside() throws Exception {
        Fixture f = fixture("Comments Project");
        long task = newTask(f.sprintId(), "Discussed", 3, null);

        for (String email : List.of(ADMIN, PM, DEV, TESTER, DEVOPS)) {
            postAs("/api/tasks/" + task + "/comments", demoToken(email), obj("body", "Comment from " + email))
                    .andExpect(status().isCreated()).andExpect(jsonPath("$.author.email").value(email));
        }
        getAs("/api/tasks/" + task + "/comments", demoToken(DEV)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(5));

        // outsiders cannot read or write
        for (String t : List.of(demoToken(DEV2), pm2Token())) {
            postAs("/api/tasks/" + task + "/comments", t, obj("body", "intruder")).andExpect(status().isForbidden());
            getAs("/api/tasks/" + task + "/comments", t).andExpect(status().isForbidden());
        }
        postAs("/api/tasks/" + task + "/comments", demoToken(DEV), obj("body", "  ")).andExpect(status().isBadRequest());
        postAs("/api/tasks/" + task + "/comments", demoToken(DEV), obj("body", "x".repeat(1001))).andExpect(status().isBadRequest());

        // commenting grants no status permission and changes nothing
        patchAs("/api/tasks/" + task + "/status", demoToken(TESTER), obj("status", "DONE")).andExpect(status().isForbidden());
        patchAs("/api/tasks/" + task + "/status", demoToken(DEVOPS), obj("status", "DONE")).andExpect(status().isForbidden());
        getAs("/api/tasks/" + task, demoToken(PM)).andExpect(jsonPath("$.status").value("TODO")).andExpect(jsonPath("$.commentCount").value(5));
    }

    // =====================================================================================================
    // Project isolation
    // =====================================================================================================

    @Test
    void usersOutsideAProjectCannotSeeItsSprintsOrTasks() throws Exception {
        Fixture f = fixture("Isolation Project");
        long task = newTask(f.sprintId(), "Secret task", 3, f.devId());
        String dev2 = demoToken(DEV2), pm2 = pm2Token();

        for (String t : List.of(dev2, pm2)) {
            getAs("/api/projects/" + f.projectId() + "/sprints", t).andExpect(status().isForbidden());
            getAs("/api/projects/" + f.projectId() + "/tasks", t).andExpect(status().isForbidden());
            getAs("/api/sprints/" + f.sprintId(), t).andExpect(status().isForbidden());
            getAs("/api/sprints/" + f.sprintId() + "/tasks", t).andExpect(status().isForbidden());
            getAs("/api/tasks/" + task, t).andExpect(status().isForbidden());
            getAs("/api/sprints?projectId=" + f.projectId(), t).andExpect(status().isForbidden());
            getAs("/api/tasks?projectId=" + f.projectId(), t).andExpect(status().isForbidden());
            getAs("/api/analytics/sprints/" + f.sprintId() + "/progress", t).andExpect(status().isForbidden());
            getAs("/api/analytics/sprints/" + f.sprintId() + "/burndown", t).andExpect(status().isForbidden());
            getAs("/api/analytics/velocity?projectId=" + f.projectId(), t).andExpect(status().isForbidden());
        }
        // unfiltered lists simply never contain the project's data
        getAs("/api/tasks?q=Secret", dev2).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        getAs("/api/tasks?q=Secret", pm2).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        getAs("/api/tasks?q=Secret", demoToken(DEV)).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void unauthenticatedRequestsToMilestoneTwoEndpointsAreRejected() throws Exception {
        getAs("/api/sprints", null).andExpect(status().isUnauthorized());
        getAs("/api/tasks", null).andExpect(status().isUnauthorized());
        getAs("/api/issues", null).andExpect(status().isUnauthorized());
        getAs("/api/notifications", null).andExpect(status().isUnauthorized());
        getAs("/api/analytics/overview", null).andExpect(status().isUnauthorized());
        getAs("/api/events", null).andExpect(status().isUnauthorized());
    }

    // =====================================================================================================
    // Milestone 1 integration
    // =====================================================================================================

    @Test
    void removingAMemberUnassignsTheirTasksAndDeletingAProjectRemovesItsSprintsAndTasks() throws Exception {
        Fixture f = fixture("Cleanup Project");
        String pm = demoToken(PM);
        long task = newTask(f.sprintId(), "Ops work", 2, f.devopsId());

        deleteAs("/api/projects/" + f.projectId() + "/members/" + f.devopsId(), pm).andExpect(status().isNoContent());
        getAs("/api/tasks/" + task, pm).andExpect(status().isOk()).andExpect(jsonPath("$.assignee").isEmpty());

        deleteAs("/api/projects/" + f.projectId(), pm).andExpect(status().isNoContent());
        getAs("/api/sprints/" + f.sprintId(), pm).andExpect(status().isNotFound());
        getAs("/api/tasks/" + task, pm).andExpect(status().isNotFound());
    }

    @Test
    void kafkaSwitchedOffProducesNoOutboxRows() throws Exception {
        Fixture f = fixture("No Kafka Project");
        long before = outbox.count();
        long task = newTask(f.sprintId(), "Quiet task", 1, f.devId());
        patchAs("/api/tasks/" + task + "/status", demoToken(DEV), obj("status", "DONE")).andExpect(status().isOk());
        postAs("/api/sprints/" + f.sprintId() + "/complete", demoToken(PM), null).andExpect(status().isOk());
        org.junit.jupiter.api.Assertions.assertEquals(before, outbox.count());
    }

    // =====================================================================================================
    // Filters, "my tasks", analytics
    // =====================================================================================================

    @Test
    void filtersSearchAndMyTasksWork() throws Exception {
        Fixture f = fixture("Filter Project");
        String dev = demoToken(DEV);
        long alpha = newTask(f.sprintId(), "Alpha search me", 3, f.devId());
        long beta = newTask(f.sprintId(), "Beta", 5, f.devId());
        newTask(f.sprintId(), "Gamma", 8, f.testerId());
        patchAs("/api/tasks/" + beta + "/status", dev, obj("status", "DONE")).andExpect(status().isOk());

        getAs("/api/tasks?projectId=" + f.projectId(), dev).andExpect(jsonPath("$.totalElements").value(3));
        getAs("/api/tasks?projectId=" + f.projectId() + "&q=alpha", dev).andExpect(jsonPath("$.totalElements").value(1));
        getAs("/api/tasks?projectId=" + f.projectId() + "&status=DONE", dev).andExpect(jsonPath("$.totalElements").value(1));
        getAs("/api/tasks?projectId=" + f.projectId() + "&priority=MEDIUM", dev).andExpect(jsonPath("$.totalElements").value(3));
        getAs("/api/tasks?projectId=" + f.projectId() + "&priority=CRITICAL", dev).andExpect(jsonPath("$.totalElements").value(0));
        getAs("/api/sprints/" + f.sprintId() + "/tasks", dev).andExpect(jsonPath("$.length()").value(3));

        getAs("/api/tasks/my?q=alpha", dev).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value((int) alpha));
        getAs("/api/tasks/my?status=TODO", demoToken(TESTER)).andExpect(status().isOk())
                .andExpect(jsonPath("$.content[?(@.assignee.email != '" + TESTER + "')]").isEmpty());
    }

    @Test
    void progressVelocityAndBurndownAreCalculatedFromRealTasks() throws Exception {
        Fixture f = fixture("Analytics Project");
        String pm = demoToken(PM);
        long done = newTask(f.sprintId(), "Done one", 5, f.devId());
        long working = newTask(f.sprintId(), "Working", 3, f.devId());
        newTask(f.sprintId(), "Waiting", 2, f.testerId());
        patchAs("/api/tasks/" + done + "/status", pm, obj("status", "DONE")).andExpect(status().isOk());
        patchAs("/api/tasks/" + working + "/status", pm, obj("status", "IN_PROGRESS")).andExpect(status().isOk());

        getAs("/api/analytics/sprints/" + f.sprintId() + "/progress", demoToken(DEV)).andExpect(status().isOk())
                .andExpect(jsonPath("$.totalTasks").value(3)).andExpect(jsonPath("$.doneTasks").value(1))
                .andExpect(jsonPath("$.inProgressTasks").value(1)).andExpect(jsonPath("$.todoTasks").value(1))
                .andExpect(jsonPath("$.pendingTasks").value(2)).andExpect(jsonPath("$.totalPoints").value(10))
                .andExpect(jsonPath("$.completedPoints").value(5)).andExpect(jsonPath("$.progressPercent").value(33))
                .andExpect(jsonPath("$.velocity").value(5));

        long empty = newSprint(f.projectId(), "Empty sprint", false);       // zero tasks: 0%, no division by zero
        getAs("/api/analytics/sprints/" + empty + "/progress", pm).andExpect(status().isOk())
                .andExpect(jsonPath("$.totalTasks").value(0)).andExpect(jsonPath("$.progressPercent").value(0));

        getAs("/api/analytics/sprints/" + f.sprintId() + "/burndown", pm).andExpect(status().isOk())
                .andExpect(jsonPath("$.totalPoints").value(10)).andExpect(jsonPath("$.points.length()").value(14))
                .andExpect(jsonPath("$.points[0].ideal").value(10.0));

        postAs("/api/sprints/" + f.sprintId() + "/complete", pm, null).andExpect(status().isOk());
        getAs("/api/analytics/velocity?projectId=" + f.projectId(), pm).andExpect(status().isOk())
                .andExpect(jsonPath("$.sprints.length()").value(1)).andExpect(jsonPath("$.sprints[0].completedPoints").value(5))
                .andExpect(jsonPath("$.averageVelocity").value(5.0));

        getAs("/api/analytics/overview", pm).andExpect(status().isOk()).andExpect(jsonPath("$.totalSprints").isNumber());
        getAs("/api/analytics/overview", demoToken(DEVOPS)).andExpect(status().isOk());
    }

    @Test
    void roleDashboardsIncludeTaskFigures() throws Exception {
        fixture("Dashboard Project");
        getAs("/api/dashboard/manager", demoToken(PM)).andExpect(status().isOk()).andExpect(jsonPath("$.stats.totalTasks").isNumber());
        getAs("/api/dashboard/developer", demoToken(DEV)).andExpect(status().isOk()).andExpect(jsonPath("$.stats.myTasks").isNumber());
        getAs("/api/dashboard/admin", demoToken(ADMIN)).andExpect(status().isOk()).andExpect(jsonPath("$.stats.totalSprints").isNumber());
    }
}
