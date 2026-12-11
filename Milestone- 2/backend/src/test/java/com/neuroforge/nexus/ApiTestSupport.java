package com.neuroforge.nexus;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.AfterEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Shared helpers for the Milestone 2 API tests. Uses the seeded demo accounts (H2, Kafka switched off). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
abstract class ApiTestSupport {
    static final String DEMO_PASSWORD = "Test@12345";
    static final String USER_PASSWORD = "Strong#Pass1";

    static final String ADMIN = "admin@neuroforge.local";
    static final String PM = "manager@neuroforge.local";
    static final String DEV = "developer@neuroforge.local";
    static final String DEV2 = "developer2@neuroforge.local";   // member of the seeded projects, but NOT of test fixtures
    static final String TESTER = "tester@neuroforge.local";
    static final String DEVOPS = "devops@neuroforge.local";
    static final String PM2 = "pm2.outsider@example.com";       // a second, unrelated Project Manager

    @Autowired protected MockMvc mvc;
    @Autowired protected ObjectMapper mapper;

    /** Fixture projects are deleted after every test (through the real API, which also exercises the cascade), so the
     *  Milestone 1 tests that count a user's projects keep seeing exactly the seeded demo data. */
    private final List<Long> fixtureProjects = new ArrayList<>();

    @AfterEach
    void removeFixtureProjects() {
        for (Long id : fixtureProjects) {
            try {
                mvc.perform(delete("/api/projects/" + id).header("Authorization", demoToken(PM)));
            } catch (Exception ignored) {
                // best effort: a failed cleanup must not hide the real test result
            }
        }
    }

    // ---------- tokens and requests ----------

    protected String demoToken(String email) throws Exception {
        return login(email, DEMO_PASSWORD);
    }

    protected String login(String email, String password) throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return "Bearer " + JsonPath.read(body, "$.token");
    }

    protected ResultActions send(MockHttpServletRequestBuilder b, String token, Object body) throws Exception {
        if (token != null) b.header("Authorization", token);
        if (body != null) b.contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(body));
        return mvc.perform(b);
    }

    protected ResultActions getAs(String url, String token) throws Exception { return send(get(url), token, null); }
    protected ResultActions postAs(String url, String token, Object body) throws Exception { return send(post(url), token, body); }
    protected ResultActions putAs(String url, String token, Object body) throws Exception { return send(put(url), token, body); }
    protected ResultActions patchAs(String url, String token, Object body) throws Exception { return send(patch(url), token, body); }
    protected ResultActions deleteAs(String url, String token) throws Exception { return send(delete(url), token, null); }

    /** Builds a JSON object from key/value pairs; null values are kept. */
    protected static Map<String, Object> obj(Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }

    protected static long idOf(ResultActions result) throws Exception {
        Number n = JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.id");
        return n.longValue();
    }

    protected static <T> T read(ResultActions result, String path) throws Exception {
        return JsonPath.read(result.andReturn().getResponse().getContentAsString(), path);
    }

    // ---------- users ----------

    protected long userId(String email) throws Exception {
        String admin = demoToken(ADMIN);
        String body = getAs("/api/users?q=" + email, admin).andReturn().getResponse().getContentAsString();
        List<Number> ids = JsonPath.read(body, "$.content[?(@.email=='" + email + "')].id");
        return ids.get(0).longValue();
    }

    /** Creates a user through the Admin API if it does not exist yet; its password is USER_PASSWORD. */
    protected long ensureUser(String email, String role) throws Exception {
        String admin = demoToken(ADMIN);
        var result = postAs("/api/users", admin, obj("fullName", "Test " + role, "email", email, "password", USER_PASSWORD, "role", role));
        int code = result.andReturn().getResponse().getStatus();
        if (code == 201) return idOf(result);
        return userId(email);
    }

    // ---------- fixture: a project with an ACTIVE sprint ----------

    /** Project managed by PM (Maya) with members DEV, TESTER, DEVOPS, plus one ACTIVE sprint. DEV2 and PM2 are outsiders. */
    protected record Fixture(long projectId, long sprintId, long devId, long testerId, long devopsId, long dev2Id) {}

    protected Fixture fixture(String name) throws Exception {
        String pm = demoToken(PM);
        long dev = userId(DEV), tester = userId(TESTER), devops = userId(DEVOPS), dev2 = userId(DEV2);
        long project = idOf(postAs("/api/projects", pm, obj(
                "projectName", name, "description", "Fixture project", "projectType", "Web Application",
                "startDate", "2026-01-01", "endDate", "2027-01-01", "technologyStack", "Angular, Spring Boot",
                "priority", "MEDIUM", "status", "ACTIVE", "memberIds", List.of(dev, tester, devops)))
                .andExpect(status().isCreated()));
        fixtureProjects.add(project);
        long sprint = newSprint(project, "Sprint A", true);
        return new Fixture(project, sprint, dev, tester, devops, dev2);
    }

    protected long newSprint(long projectId, String name, boolean start) throws Exception {
        String pm = demoToken(PM);
        long sprint = idOf(postAs("/api/sprints", pm, obj("projectId", projectId, "name", name, "goal", "Goal of " + name,
                "startDate", "2026-12-01", "endDate", "2026-12-14")).andExpect(status().isCreated()));
        if (start) postAs("/api/sprints/" + sprint + "/start", pm, null).andExpect(status().isOk());
        return sprint;
    }

    protected Map<String, Object> taskBody(long sprintId, String title, String type, Integer points, Long assigneeId) {
        return obj("sprintId", sprintId, "title", title, "description", "About " + title, "type", type,
                "priority", "MEDIUM", "storyPoints", points, "assigneeId", assigneeId);
    }

    /** Creates a task as the owning Project Manager (Maya). */
    protected long newTask(long sprintId, String title, int points, Long assigneeId) throws Exception {
        return idOf(postAs("/api/tasks", demoToken(PM), taskBody(sprintId, title, "FEATURE", points, assigneeId)).andExpect(status().isCreated()));
    }
}
