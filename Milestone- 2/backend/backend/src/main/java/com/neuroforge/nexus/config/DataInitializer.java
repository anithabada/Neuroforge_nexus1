package com.neuroforge.nexus.config;

import com.neuroforge.nexus.entity.*;
import com.neuroforge.nexus.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** Creates the five roles and (for LOCAL DEMO ONLY) demo accounts and sample projects. */
@Component
public class DataInitializer implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final RoleRepository roles;
    private final UserRepository users;
    private final ProjectRepository projects;
    private final ProjectMemberRepository members;
    private final SprintRepository sprints;
    private final TaskRepository tasks;
    private final TaskCommentRepository comments;
    private final IssueRepository issues;
    private final PasswordEncoder encoder;
    private final boolean seed;
    private final String demoPassword;

    public DataInitializer(RoleRepository roles, UserRepository users, ProjectRepository projects,
                           ProjectMemberRepository members, SprintRepository sprints, TaskRepository tasks,
                           TaskCommentRepository comments, IssueRepository issues, PasswordEncoder encoder,
                           @Value("${app.seed.demo-data:true}") boolean seed,
                           @Value("${app.seed.demo-password:}") String demoPassword) {
        this.roles = roles;
        this.users = users;
        this.projects = projects;
        this.members = members;
        this.sprints = sprints;
        this.tasks = tasks;
        this.comments = comments;
        this.issues = issues;
        this.encoder = encoder;
        this.seed = seed;
        this.demoPassword = demoPassword;
    }

    @Override
    @Transactional
    public void run(String... args) {
        for (String name : RoleNames.ALL) {
            if (roles.findByRoleName(name).isEmpty()) roles.save(new Role(name));
        }
        if (users.count() > 0) return;
        if (!seed || demoPassword == null || demoPassword.isBlank()) {
            log.warn("No users exist and DEMO_PASSWORD is not set, so no demo accounts were created. "
                    + "Copy .env.example to .env (or run database/sample-data.sql) to get the demo accounts.");
            return;
        }
        User admin = user("Alex Admin", "admin@neuroforge.local", RoleNames.ADMIN);
        User manager = user("Maya Manager", "manager@neuroforge.local", RoleNames.PROJECT_MANAGER);
        User dev = user("Dev Kumar", "developer@neuroforge.local", RoleNames.DEVELOPER);
        User dev2 = user("Priya Developer", "developer2@neuroforge.local", RoleNames.DEVELOPER);
        User tester = user("Tina Tester", "tester@neuroforge.local", RoleNames.TESTER);
        User devops = user("Omar DevOps", "devops@neuroforge.local", RoleNames.DEVOPS_ENGINEER);

        Project college = project("College Management System",
                "Manage students, courses, attendance and results for a college.",
                "Web Application", LocalDate.now().minusDays(20), LocalDate.now().plusDays(60), Priority.HIGH,
                ProjectStatus.ACTIVE, "Angular, Spring Boot, PostgreSQL",
                "1. Students can register and log in.\n2. Admin can create courses.\n3. Faculty can mark attendance.\n4. Students can view results.", manager);
        Project shop = project("E-Commerce Application",
                "Online store with catalogue, cart, checkout and order tracking.",
                "Web Application", LocalDate.now().minusDays(5), LocalDate.now().plusDays(90), Priority.MEDIUM,
                ProjectStatus.PLANNING, "React, Node.js, MongoDB",
                "1. Browse products.\n2. Add to cart.\n3. Pay securely.\n4. Track orders.", manager);
        Project hospital = project("Hospital Management Platform",
                "Patient records, appointments and billing for a multi-branch hospital.",
                "Enterprise Platform", LocalDate.now().minusDays(60), LocalDate.now().minusDays(2), Priority.CRITICAL,
                ProjectStatus.COMPLETED, "Java, Spring Boot, PostgreSQL, Docker",
                "1. Register patients.\n2. Book appointments.\n3. Generate invoices.", manager);

        add(college, dev, dev2, tester, devops);
        add(shop, dev, tester);
        add(hospital, dev2, tester, devops);
        seedAgile(college, shop, manager, dev, dev2, tester, devops);
        log.warn("Demo accounts created (*@neuroforge.local). They are for LOCAL DEVELOPMENT ONLY - do not use in production.");
    }

    /**
     * Milestone 2 demo data: real sprint/task/comment/issue rows (never hard-coded dashboard numbers).
     * Written straight to the database, so it creates no Kafka events and no notifications.
     */
    private void seedAgile(Project college, Project shop, User manager, User dev, User dev2, User tester, User devops) {
        LocalDate today = LocalDate.now();
        LocalDateTime now = LocalDateTime.now();

        Sprint s1 = sprint(college, "Sprint 1 - Foundations", "Set up the repository, database and build.",
                today.minusDays(20), today.minusDays(7), SprintStatus.COMPLETED);
        task(s1, manager, dev, "Project setup", "Repository, build and environments.", TaskType.FEATURE, Priority.MEDIUM, TaskStatus.DONE, 2, now.minusDays(18));
        task(s1, manager, dev2, "Database schema", "Tables for students, courses and results.", TaskType.FEATURE, Priority.HIGH, TaskStatus.DONE, 5, now.minusDays(14));
        task(s1, manager, devops, "Build pipeline script", "Automatic build for every commit.", TaskType.DEVOPS, Priority.MEDIUM, TaskStatus.DONE, 3, now.minusDays(10));

        Sprint s2 = sprint(college, "Sprint 2 - Core Features", "Login, registration and student records.",
                today.minusDays(6), today.plusDays(8), SprintStatus.ACTIVE);
        Task login = task(s2, manager, dev, "Login page", "Email and password login with validation.", TaskType.FEATURE, Priority.HIGH, TaskStatus.IN_PROGRESS, 5, null);
        task(s2, manager, dev2, "Registration page", "Student self-registration form.", TaskType.FEATURE, Priority.MEDIUM, TaskStatus.TODO, 3, null);
        task(s2, manager, dev, "Student records module", "List, search and edit student records.", TaskType.FEATURE, Priority.HIGH, TaskStatus.DONE, 8, now.minusDays(2));
        task(s2, manager, tester, "Test login flow", "Test valid and invalid logins.", TaskType.TESTING, Priority.MEDIUM, TaskStatus.TODO, 3, null);
        task(s2, manager, devops, "Staging deployment", "Prepare a staging environment.", TaskType.DEVOPS, Priority.HIGH, TaskStatus.TODO, 2, null);
        task(s2, tester, null, "Login button misaligned on mobile", "Seen on a small phone screen.", TaskType.BUG, Priority.LOW, TaskStatus.TODO, 0, null);
        sprint(college, "Sprint 3 - Reports", "Attendance and result reports.", today.plusDays(9), today.plusDays(22), SprintStatus.PLANNED);

        Sprint shop1 = sprint(shop, "Sprint 1 - Catalogue", "Product catalogue and search.", today.plusDays(1), today.plusDays(14), SprintStatus.PLANNED);
        task(shop1, manager, dev, "Product catalogue", "Browse products by category.", TaskType.FEATURE, Priority.MEDIUM, TaskStatus.TODO, 5, null);
        task(shop1, tester, null, "Cart total rounding", "Total differs by one cent for some carts.", TaskType.BUG, Priority.HIGH, TaskStatus.TODO, 0, null);

        comment(login, manager, "Please follow the new design guide for the form layout.");
        comment(login, tester, "I will test this as soon as it is ready.");

        Issue issue = new Issue();
        issue.setProject(college);
        issue.setReporter(tester);
        issue.setTitle("Test server is very slow");
        issue.setDescription("Pages on the test server take more than ten seconds to load, which slows down testing.");
        issues.save(issue);
    }

    private Sprint sprint(Project p, String name, String goal, LocalDate start, LocalDate end, SprintStatus status) {
        Sprint s = new Sprint();
        s.setProject(p);
        s.setName(name);
        s.setGoal(goal);
        s.setStartDate(start);
        s.setEndDate(end);
        s.setStatus(status);
        return sprints.save(s);
    }

    private Task task(Sprint s, User createdBy, User assignee, String title, String description, TaskType type,
                      Priority priority, TaskStatus status, int points, LocalDateTime completedAt) {
        Task t = new Task();
        t.setProject(s.getProject());
        t.setSprint(s);
        t.setTitle(title);
        t.setDescription(description);
        t.setType(type);
        t.setPriority(priority);
        t.setStatus(status);
        t.setStoryPoints(points);
        t.setAssignee(assignee);
        t.setCreatedBy(createdBy);
        t.setCompletedAt(completedAt);
        return tasks.save(t);
    }

    private void comment(Task t, User author, String body) {
        TaskComment c = new TaskComment();
        c.setTask(t);
        c.setAuthor(author);
        c.setBody(body);
        comments.save(c);
    }

    private User user(String name, String email, String role) {
        User u = new User();
        u.setFullName(name);
        u.setEmail(email);
        u.setPassword(encoder.encode(demoPassword));
        u.setRole(roles.findByRoleName(role).orElseThrow());
        u.setEnabled(true);
        return users.save(u);
    }

    private Project project(String name, String desc, String type, LocalDate start, LocalDate end, Priority pr,
                            ProjectStatus st, String tech, String req, User manager) {
        Project p = new Project();
        p.setProjectName(name);
        p.setDescription(desc);
        p.setProjectType(type);
        p.setStartDate(start);
        p.setEndDate(end);
        p.setPriority(pr);
        p.setStatus(st);
        p.setTechnologyStack(tech);
        p.setRequirements(req);
        p.setManager(manager);
        return projects.save(p);
    }

    private void add(Project p, User... team) {
        for (User u : List.of(team)) members.save(new ProjectMember(p, u));
    }
}
