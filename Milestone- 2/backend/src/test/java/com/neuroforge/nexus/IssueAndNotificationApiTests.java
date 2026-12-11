package com.neuroforge.nexus;

import com.jayway.jsonpath.JsonPath;
import com.neuroforge.nexus.entity.*;
import com.neuroforge.nexus.event.EventMessage;
import com.neuroforge.nexus.repository.*;
import com.neuroforge.nexus.service.EventProcessingService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Project issue reporting and notifications for all five roles and project isolation.
 * Kafka is off in these tests, so events are handed straight to EventProcessingService - exactly what the Kafka
 * consumer does - which lets the notification rules be tested without a broker.
 */
class IssueAndNotificationApiTests extends ApiTestSupport {

    @Autowired EventProcessingService processor;
    @Autowired IssueRepository issues;
    @Autowired TaskRepository tasks;
    @Autowired SprintRepository sprints;
    @Autowired UserRepository users;
    @Autowired EventLogRepository eventLog;

    private String pm2Token() throws Exception {
        ensureUser(PM2, "ROLE_PROJECT_MANAGER");
        return login(PM2, USER_PASSWORD);
    }

    private Object issueBody(long projectId, String title, String description) {
        return obj("projectId", projectId, "title", title, "description", description);
    }

    private EventMessage issueEvent(long issueId, String reporterEmail) {
        Issue issue = issues.findById(issueId).orElseThrow();
        return EventMessage.forIssue(issue, users.findByEmailIgnoreCase(reporterEmail).orElseThrow());
    }

    /** How many ISSUE_REPORTED notifications for this issue the user can see. */
    private int issueNotifications(String token, long issueId) throws Exception {
        String body = getAs("/api/notifications?size=100", token).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        List<Object> hits = JsonPath.read(body, "$.content[?(@.type=='ISSUE_REPORTED' && @.referenceId==" + issueId + ")]");
        return hits.size();
    }

    // ---------------------------------------------------------------------------------------------------
    // Reporting: five roles, validation, isolation
    // ---------------------------------------------------------------------------------------------------

    @Test
    void allFiveRolesCanReportIssuesInTheirProjects() throws Exception {
        Fixture f = fixture("Issue Five Roles Project");
        for (String email : List.of(ADMIN, PM, DEV, TESTER, DEVOPS)) {
            postAs("/api/issues", demoToken(email), issueBody(f.projectId(), "Issue by " + email.substring(0, 5), "Something is wrong in the project."))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.id").isNumber())
                    .andExpect(jsonPath("$.projectId").value((int) f.projectId()))
                    .andExpect(jsonPath("$.reporter.email").value(email))
                    .andExpect(jsonPath("$.description").value("Something is wrong in the project."))
                    .andExpect(jsonPath("$.createdAt").isNotEmpty());
        }
    }

    @Test
    void peopleOutsideTheProjectCannotReportIssues() throws Exception {
        Fixture f = fixture("Issue Outsider Project");
        postAs("/api/issues", demoToken(DEV2), issueBody(f.projectId(), "Intruder", "Not my project")).andExpect(status().isForbidden());
        postAs("/api/issues", pm2Token(), issueBody(f.projectId(), "Intruder", "Not my project")).andExpect(status().isForbidden());
        ensureUser("tester.outsider@example.com", "ROLE_TESTER");
        postAs("/api/issues", login("tester.outsider@example.com", USER_PASSWORD), issueBody(f.projectId(), "Intruder", "x")).andExpect(status().isForbidden());
        postAs("/api/issues", null, issueBody(f.projectId(), "Anonymous", "x")).andExpect(status().isUnauthorized());
    }

    @Test
    void issueFieldsAreValidated() throws Exception {
        Fixture f = fixture("Issue Validation Project");
        String dev = demoToken(DEV);
        postAs("/api/issues", dev, issueBody(f.projectId(), "t".repeat(51), "desc")).andExpect(status().isBadRequest());
        postAs("/api/issues", dev, issueBody(f.projectId(), "t".repeat(50), "desc")).andExpect(status().isCreated());
        postAs("/api/issues", dev, issueBody(f.projectId(), "   ", "desc")).andExpect(status().isBadRequest());
        postAs("/api/issues", dev, issueBody(f.projectId(), "Title", "   ")).andExpect(status().isBadRequest());
        postAs("/api/issues", dev, issueBody(f.projectId(), "Title", "d".repeat(2001))).andExpect(status().isBadRequest());
        postAs("/api/issues", dev, issueBody(f.projectId(), "Title", "d".repeat(2000))).andExpect(status().isCreated());
        postAs("/api/issues", dev, issueBody(999999, "Title", "desc")).andExpect(status().isNotFound());
        postAs("/api/issues", dev, issueBody(f.projectId(), "  Trimmed  ", "desc")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Trimmed"));
    }

    @Test
    void issuesAreVisibleOnlyInAssignedProjects() throws Exception {
        Fixture f = fixture("Issue Visibility Project");
        long issue = idOf(postAs("/api/issues", demoToken(DEV), issueBody(f.projectId(), "Visible to team only", "details")).andExpect(status().isCreated()));

        for (String email : List.of(DEV, TESTER, DEVOPS, PM, ADMIN)) {
            String t = demoToken(email);
            getAs("/api/issues/" + issue, t).andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Visible to team only"));
            getAs("/api/projects/" + f.projectId() + "/issues", t).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
        }
        for (String t : List.of(demoToken(DEV2), pm2Token())) {
            getAs("/api/issues/" + issue, t).andExpect(status().isForbidden());
            getAs("/api/projects/" + f.projectId() + "/issues", t).andExpect(status().isForbidden());
            getAs("/api/issues?projectId=" + f.projectId(), t).andExpect(status().isForbidden());
            getAs("/api/issues?q=Visible", t).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        }
        getAs("/api/issues?q=Visible", demoToken(TESTER)).andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void reportingAnIssueNeverChangesTasksOrGrantsPermissions() throws Exception {
        Fixture f = fixture("Issue Separation Project");
        long task = newTask(f.sprintId(), "Untouched task", 3, f.testerId());
        String tester = demoToken(TESTER), devops = demoToken(DEVOPS);

        postAs("/api/issues", tester, issueBody(f.projectId(), "Tester issue", "d")).andExpect(status().isCreated());
        postAs("/api/issues", devops, issueBody(f.projectId(), "DevOps issue", "d")).andExpect(status().isCreated());

        patchAs("/api/tasks/" + task + "/status", tester, obj("status", "DONE")).andExpect(status().isForbidden());
        patchAs("/api/tasks/" + task + "/status", devops, obj("status", "DONE")).andExpect(status().isForbidden());
        postAs("/api/tasks", tester, taskBody(f.sprintId(), "Feature", "FEATURE", 1, null)).andExpect(status().isForbidden());
        getAs("/api/tasks/" + task, demoToken(PM)).andExpect(jsonPath("$.status").value("TODO"));
    }

    // ---------------------------------------------------------------------------------------------------
    // Notifications
    // ---------------------------------------------------------------------------------------------------

    @Test
    void issueNotificationsReachExactlyTheProjectTeamExceptTheReporter() throws Exception {
        Fixture f = fixture("Issue Notify Project");
        long issue = idOf(postAs("/api/issues", demoToken(DEV), issueBody(f.projectId(), "Build is failing", "It fails on main")).andExpect(status().isCreated()));

        assertTrue(processor.process(issueEvent(issue, DEV)));

        assertEquals(1, issueNotifications(demoToken(PM), issue), "project manager");
        assertEquals(1, issueNotifications(demoToken(TESTER), issue), "tester");
        assertEquals(1, issueNotifications(demoToken(DEVOPS), issue), "devops");
        assertEquals(0, issueNotifications(demoToken(DEV), issue), "reporter is not notified");
        assertEquals(0, issueNotifications(demoToken(ADMIN), issue), "admin is not a project member");
        assertEquals(0, issueNotifications(demoToken(DEV2), issue), "developer outside the project");
        assertEquals(0, issueNotifications(pm2Token(), issue), "project manager of another project");
    }

    @Test
    void duplicateIssueEventsCreateOneLogRowAndOneNotificationPerRecipient() throws Exception {
        Fixture f = fixture("Issue Duplicate Project");
        long issue = idOf(postAs("/api/issues", demoToken(TESTER), issueBody(f.projectId(), "Duplicate me", "d")).andExpect(status().isCreated()));
        EventMessage message = issueEvent(issue, TESTER);

        assertTrue(processor.process(message));
        assertFalse(processor.process(message), "second delivery of the same event must be ignored");
        assertFalse(processor.process(message));

        assertEquals(1, eventLog.countByEventId(message.eventId()));
        assertEquals(1, issueNotifications(demoToken(DEV), issue));
        assertEquals(1, issueNotifications(demoToken(PM), issue));
    }

    @Test
    void notificationsStopBeingVisibleWhenAMemberLeavesTheProject() throws Exception {
        Fixture f = fixture("Issue Leaver Project");
        long issue = idOf(postAs("/api/issues", demoToken(DEV), issueBody(f.projectId(), "Leaver sees this", "d")).andExpect(status().isCreated()));
        processor.process(issueEvent(issue, DEV));
        String devops = demoToken(DEVOPS);
        assertEquals(1, issueNotifications(devops, issue));

        deleteAs("/api/projects/" + f.projectId() + "/members/" + f.devopsId(), demoToken(PM)).andExpect(status().isNoContent());

        assertEquals(0, issueNotifications(devops, issue), "no longer a member: notification is hidden");
        assertEquals(1, issueNotifications(demoToken(TESTER), issue), "other members are unaffected");
        getAs("/api/issues/" + issue, devops).andExpect(status().isForbidden());
    }

    @Test
    void usersReadOnlyTheirOwnNotifications() throws Exception {
        Fixture f = fixture("Issue Read Project");
        long issue = idOf(postAs("/api/issues", demoToken(DEV), issueBody(f.projectId(), "Read me", "d")).andExpect(status().isCreated()));
        processor.process(issueEvent(issue, DEV));
        String tester = demoToken(TESTER), devops = demoToken(DEVOPS);

        String body = getAs("/api/notifications?unreadOnly=true&size=100", tester).andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(body, "$.content[?(@.referenceId==" + issue + ")].id");
        long testerNotification = ids.get(0).longValue();

        patchAs("/api/notifications/" + testerNotification + "/read", devops, null).andExpect(status().isNotFound());      // someone else's
        patchAs("/api/notifications/" + testerNotification + "/read", tester, null)
                .andExpect(status().isOk()).andExpect(jsonPath("$.seen").value(true));

        postAs("/api/notifications/read-all", tester, null).andExpect(status().isNoContent());
        getAs("/api/notifications/unread-count", tester).andExpect(status().isOk()).andExpect(jsonPath("$.unread").value(0));
        getAs("/api/notifications/unread-count", devops).andExpect(status().isOk()).andExpect(jsonPath("$.unread").isNumber());
    }

    @Test
    void taskAndSprintEventsNotifyTheRightPeopleOnly() throws Exception {
        Fixture f = fixture("Task Notify Project");
        long taskId = newTask(f.sprintId(), "Notify task", 3, f.devId());
        Task task = tasks.findById(taskId).orElseThrow();
        User pm = users.findByEmailIgnoreCase(PM).orElseThrow();
        User dev = users.findByEmailIgnoreCase(DEV).orElseThrow();

        // assignment: the assignee is told (assigned by the Project Manager)
        processor.process(EventMessage.forTask(EventType.TASK_ASSIGNED, task, pm, null, null, null));
        getAs("/api/notifications?size=100", demoToken(DEV)).andExpect(jsonPath("$.content[?(@.type=='TASK_ASSIGNED' && @.referenceId==" + taskId + ")]").isNotEmpty());
        // self-assignment: nobody is told about their own action
        long selfTask = newTask(f.sprintId(), "Self assigned", 1, f.devId());
        processor.process(EventMessage.forTask(EventType.TASK_ASSIGNED, tasks.findById(selfTask).orElseThrow(), dev, null, null, null));
        getAs("/api/notifications?size=100", demoToken(DEV)).andExpect(jsonPath("$.content[?(@.referenceId==" + selfTask + ")]").isEmpty());

        // completion by the developer: the project manager is told, the developer is not
        processor.process(EventMessage.forTask(EventType.TASK_COMPLETED, task, dev, TaskStatus.IN_PROGRESS, TaskStatus.DONE, "BOARD"));
        getAs("/api/notifications?size=100", demoToken(PM)).andExpect(jsonPath("$.content[?(@.type=='TASK_COMPLETED' && @.referenceId==" + taskId + ")]").isNotEmpty());
        getAs("/api/notifications?size=100", demoToken(DEV)).andExpect(jsonPath("$.content[?(@.type=='TASK_COMPLETED' && @.referenceId==" + taskId + ")]").isEmpty());

        // sprint completion by the project manager: the team is told, outsiders are not
        Sprint sprint = sprints.findById(f.sprintId()).orElseThrow();
        processor.process(EventMessage.forSprint(EventType.SPRINT_COMPLETED, sprint, pm));
        for (String email : List.of(DEV, TESTER, DEVOPS)) {
            getAs("/api/notifications?size=100", demoToken(email))
                    .andExpect(jsonPath("$.content[?(@.type=='SPRINT_COMPLETED' && @.referenceId==" + f.sprintId() + ")]").isNotEmpty());
        }
        getAs("/api/notifications?size=100", demoToken(DEV2)).andExpect(jsonPath("$.content[?(@.type=='SPRINT_COMPLETED' && @.referenceId==" + f.sprintId() + ")]").isEmpty());
        getAs("/api/notifications?size=100", pm2Token()).andExpect(jsonPath("$.content[?(@.type=='SPRINT_COMPLETED' && @.referenceId==" + f.sprintId() + ")]").isEmpty());
    }

    // ---------------------------------------------------------------------------------------------------
    // Event audit log
    // ---------------------------------------------------------------------------------------------------

    @Test
    void eventLogIsOnlyForAdminAndProjectManagers() throws Exception {
        Fixture f = fixture("Event Log Project");
        long issue = idOf(postAs("/api/issues", demoToken(DEV), issueBody(f.projectId(), "Logged", "d")).andExpect(status().isCreated()));
        processor.process(issueEvent(issue, DEV));

        getAs("/api/events?projectId=" + f.projectId(), demoToken(ADMIN)).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
        getAs("/api/events?projectId=" + f.projectId(), demoToken(PM)).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1));
        getAs("/api/events?projectId=" + f.projectId(), pm2Token()).andExpect(status().isForbidden());
        for (String email : List.of(DEV, TESTER, DEVOPS)) {
            getAs("/api/events", demoToken(email)).andExpect(status().isForbidden());
        }
    }
}
