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
import java.util.List;

/** Creates the five roles and (for LOCAL DEMO ONLY) demo accounts and sample projects. */
@Component
public class DataInitializer implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final RoleRepository roles;
    private final UserRepository users;
    private final ProjectRepository projects;
    private final ProjectMemberRepository members;
    private final PasswordEncoder encoder;
    private final boolean seed;
    private final String demoPassword;

    public DataInitializer(RoleRepository roles, UserRepository users, ProjectRepository projects,
                           ProjectMemberRepository members, PasswordEncoder encoder,
                           @Value("${app.seed.demo-data:true}") boolean seed,
                           @Value("${app.seed.demo-password:}") String demoPassword) {
        this.roles = roles;
        this.users = users;
        this.projects = projects;
        this.members = members;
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
        log.warn("Demo accounts created (*@neuroforge.local). They are for LOCAL DEVELOPMENT ONLY - do not use in production.");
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
