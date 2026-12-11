package com.neuroforge.nexus;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** End-to-end API tests (H2 in-memory database). Uses the seeded demo accounts. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NexusApiTests {
    private static final String PW = "Test@12345";

    @Autowired MockMvc mvc;

    private String login(String email) throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + PW + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return "Bearer " + JsonPath.read(body, "$.token");
    }

    private ResultActions json(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder b,
                               String token, String body) throws Exception {
        if (token != null) b.header("Authorization", token);
        return mvc.perform(b.contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private static String project(String name) {
        return "{\"projectName\":\"" + name + "\",\"description\":\"Test project\",\"projectType\":\"Web Application\","
                + "\"startDate\":\"2026-01-01\",\"endDate\":\"2026-06-01\",\"technologyStack\":\"Angular, Spring Boot\","
                + "\"priority\":\"HIGH\",\"status\":\"PLANNING\"}";
    }

private static String project(String name, int managerId) {
    return project(name).replace(
            "\"priority\":",
            "\"managerId\":" + managerId + ",\"priority\":"
    );
}

    @Test
    void registerCreatesDeveloperAndRejectsDuplicates() throws Exception {
        String body = "{\"fullName\":\"New Person\",\"email\":\"new.person@example.com\",\"password\":\"Strong#Pass1\",\"confirmPassword\":\"Strong#Pass1\"}";
        json(post("/api/auth/register"), null, body)
                .andExpect(status().isCreated()).andExpect(jsonPath("$.role").value("ROLE_DEVELOPER"));
        json(post("/api/auth/register"), null, body).andExpect(status().isConflict());
    }

    @Test
    void registerRejectsWeakPassword() throws Exception {
        json(post("/api/auth/register"), null,
                "{\"fullName\":\"Weak\",\"email\":\"weak@example.com\",\"password\":\"weak\",\"confirmPassword\":\"weak\"}")
                .andExpect(status().isBadRequest());
    }

    @Test
    void loginSucceedsAndInvalidLoginIsRejected() throws Exception {
        login("admin@neuroforge.local");
        json(post("/api/auth/login"), null, "{\"email\":\"admin@neuroforge.local\",\"password\":\"wrong\"}")
                .andExpect(status().isUnauthorized());
    }

    @Test
    void protectedEndpointsRequireAuthentication() throws Exception {
        mvc.perform(get("/api/projects")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/users").header("Authorization", "Bearer not-a-token")).andExpect(status().isUnauthorized());
    }

    @Test
    void adminCanManageUsers() throws Exception {
        String admin = login("admin@neuroforge.local");
        mvc.perform(get("/api/users").header("Authorization", admin)).andExpect(status().isOk());
        String created = json(post("/api/users"), admin,
                "{\"fullName\":\"Sam Tester\",\"email\":\"sam.tester@example.com\",\"password\":\"Strong#Pass1\",\"role\":\"ROLE_TESTER\"}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        int id = JsonPath.read(created, "$.id");
        json(patch("/api/users/" + id + "/role"), admin, "{\"role\":\"ROLE_DEVOPS_ENGINEER\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("ROLE_DEVOPS_ENGINEER"));
        json(patch("/api/users/" + id + "/status"), admin, "{\"enabled\":false}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.enabled").value(false));
        json(post("/api/auth/login"), null, "{\"email\":\"sam.tester@example.com\",\"password\":\"Strong#Pass1\"}")
                .andExpect(status().isForbidden());
    }

    @Test
    void nonAdminsCannotManageUsers() throws Exception {
        for (String email : new String[]{"developer@neuroforge.local", "tester@neuroforge.local",
                "devops@neuroforge.local", "manager@neuroforge.local"}) {
            mvc.perform(get("/api/users").header("Authorization", login(email))).andExpect(status().isForbidden());
        }
    }

    @Test
    void projectManagerCanCreateEditAssignAndDelete() throws Exception {
        String pm = login("manager@neuroforge.local");
        String created = json(post("/api/projects"), pm, project("PM Project"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.manager.email").value("manager@neuroforge.local"))
                .andReturn().getResponse().getContentAsString();
        int id = JsonPath.read(created, "$.id");

        json(put("/api/projects/" + id), pm, project("PM Project Renamed"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.projectName").value("PM Project Renamed"));

        String users = mvc.perform(get("/api/users/assignable").header("Authorization", pm))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        java.util.List<Integer> devIds = JsonPath.read(users, "$[?(@.email=='developer@neuroforge.local')].id");
        int devId = devIds.get(0);
        json(post("/api/projects/" + id + "/members"), pm, "{\"userId\":" + devId + "}").andExpect(status().isCreated());
        json(post("/api/projects/" + id + "/members"), pm, "{\"userId\":" + devId + "}").andExpect(status().isConflict());
        mvc.perform(delete("/api/projects/" + id + "/members/" + devId).header("Authorization", pm))
                .andExpect(status().isNoContent());

        mvc.perform(delete("/api/projects/" + id).header("Authorization", pm)).andExpect(status().isNoContent());
        mvc.perform(get("/api/projects/" + id).header("Authorization", pm)).andExpect(status().isNotFound());
    }

    @Test
    void developerTesterAndDevopsCannotCreateOrDeleteProjects() throws Exception {
        for (String email : new String[]{"developer@neuroforge.local", "tester@neuroforge.local", "devops@neuroforge.local"}) {
            String token = login(email);
            json(post("/api/projects"), token, project("Forbidden")).andExpect(status().isForbidden());
            mvc.perform(delete("/api/projects/1").header("Authorization", token)).andExpect(status().isForbidden());
        }
    }

    @Test
    void membersOnlySeeAssignedProjects() throws Exception {
        // The demo developer is on 2 of the 3 sample projects, the admin sees all of them.
        String dev = login("developer@neuroforge.local");
        mvc.perform(get("/api/projects").header("Authorization", dev))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(2));
        String admin = login("admin@neuroforge.local");
        mvc.perform(get("/api/projects").header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(org.hamcrest.Matchers.greaterThanOrEqualTo(3)));
    }

    @Test
    void dashboardsAreRoleSpecific() throws Exception {
        mvc.perform(get("/api/dashboard/admin").header("Authorization", login("admin@neuroforge.local"))).andExpect(status().isOk());
        mvc.perform(get("/api/dashboard/manager").header("Authorization", login("manager@neuroforge.local"))).andExpect(status().isOk());
        mvc.perform(get("/api/dashboard/tester").header("Authorization", login("tester@neuroforge.local"))).andExpect(status().isOk());
        mvc.perform(get("/api/dashboard/admin").header("Authorization", login("developer@neuroforge.local"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/dashboard/devops").header("Authorization", login("tester@neuroforge.local"))).andExpect(status().isForbidden());
    }
    @Test
    void projectAccessIsRestrictedByManagerOwnershipAndRole() throws Exception {

        // 1. Admin creates a second project manager.
        String admin = login("admin@neuroforge.local");

String secondManagerUser = json(post("/api/users"), admin,
        "{\"fullName\":\"Second Manager\","
                + "\"email\":\"second.manager@example.com\","
                + "\"password\":\"" + PW + "\","
                + "\"role\":\"ROLE_PROJECT_MANAGER\"}")
        .andExpect(status().isCreated())
        .andReturn().getResponse().getContentAsString();

int secondManagerId = JsonPath.read(secondManagerUser, "$.id");

               // 2. Second manager creates a project.
        String secondManager = login("second.manager@example.com");

        String created = json(post("/api/projects"), secondManager,
                project("Second Manager Security Project"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        int secondProjectId = JsonPath.read(created, "$.id");
// Verify that the project owner can access their own project.
mvc.perform(get("/api/projects/" + secondProjectId)
        .header("Authorization", secondManager))
        .andExpect(status().isOk());

        // 3. Original manager sees only their own projects.
        String originalManager = login("manager@neuroforge.local");

        String managerProjects = mvc.perform(
                get("/api/projects?size=100")
                        .header("Authorization", originalManager))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        java.util.List<String> managerEmails =
                JsonPath.read(managerProjects, "$.content[*].manager.email");

        org.junit.jupiter.api.Assertions.assertFalse(
        managerEmails.isEmpty(),
        "Original manager should have at least one project");

org.junit.jupiter.api.Assertions.assertTrue(
        managerEmails.stream().allMatch(
                email -> email.equals("manager@neuroforge.local")),
        "Manager should only see their own projects");

        // 4. Original manager cannot open another manager's project.
        mvc.perform(get("/api/projects/" + secondProjectId)
                .header("Authorization", originalManager))
                .andExpect(status().isForbidden());

        // 5. Developer cannot open an unassigned project.
        String developer = login("developer@neuroforge.local");

        mvc.perform(get("/api/projects/" + secondProjectId)
                .header("Authorization", developer))
                .andExpect(status().isForbidden());

        // 6. Developer cannot update a project.
        json(put("/api/projects/" + secondProjectId),
                developer, project("Unauthorized Update"))
                .andExpect(status().isForbidden());

        // 7. Admin can open another manager's project.
        mvc.perform(get("/api/projects/" + secondProjectId)
                .header("Authorization", admin))
                .andExpect(status().isOk());

        // 8. Admin can list another manager's project.
        String adminProjects = mvc.perform(
                get("/api/projects?size=100")
                        .header("Authorization", admin))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        java.util.List<Integer> adminProjectIds =
                JsonPath.read(adminProjects, "$.content[*].id");

        org.junit.jupiter.api.Assertions.assertTrue(
                adminProjectIds.contains(secondProjectId));
        // 9. Original manager cannot update another manager's project.
        json(put("/api/projects/" + secondProjectId),
                originalManager, project("Unauthorized Manager Update"))
                .andExpect(status().isForbidden());

        // 10. Original manager cannot delete another manager's project.
        mvc.perform(delete("/api/projects/" + secondProjectId)
                .header("Authorization", originalManager))
                .andExpect(status().isForbidden());

               // 11. Admin can delete a project.
        // Reuse the existing admin variable.

String adminCreated = json(post("/api/projects"), admin,
        project("Admin Delete Test", secondManagerId))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        int adminProjectId = JsonPath.read(adminCreated, "$.id");

        mvc.perform(delete("/api/projects/" + adminProjectId)
                .header("Authorization", admin))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/projects/" + adminProjectId)
                .header("Authorization", admin))
                .andExpect(status().isNotFound());
}

@Test
void allThreeMemberRolesCanOpenAssignedProjects() throws Exception {

    String pm = login("manager@neuroforge.local");

    // Project Manager creates a new project.
    String created = json(
            post("/api/projects"),
            pm,
            project("Three Role Member Access Test")
    )
            .andExpect(status().isCreated())
            .andReturn().getResponse().getContentAsString();

    int projectId = JsonPath.read(created, "$.id");

    // Get users eligible for project assignment.
    String users = mvc.perform(
            get("/api/users/assignable")
                    .header("Authorization", pm)
    )
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();

    String[] emails = {
            "developer@neuroforge.local",
            "tester@neuroforge.local",
            "devops@neuroforge.local"
    };

    for (String email : emails) {

        java.util.List<Integer> ids =
                JsonPath.read(users,
                        "$[?(@.email=='" + email + "')].id");

        org.junit.jupiter.api.Assertions.assertFalse(
                ids.isEmpty(),
                "Expected assignable user: " + email
        );

        int userId = ids.get(0);

        // User cannot access the project before assignment.
        String token = login(email);

        mvc.perform(
                get("/api/projects/" + projectId)
                        .header("Authorization", token)
        ).andExpect(status().isForbidden());

        // Project Manager adds the user.
        json(
                post("/api/projects/" + projectId + "/members"),
                pm,
                "{\"userId\":" + userId + "}"
        ).andExpect(status().isCreated());

        // Assigned member can now open the project.
        mvc.perform(
                get("/api/projects/" + projectId)
                        .header("Authorization", token)
        ).andExpect(status().isOk());
    }
// Clean up the test project so other tests remain independent.
mvc.perform(
        delete("/api/projects/" + projectId)
                .header("Authorization", pm)
).andExpect(status().isNoContent());
}          
}
