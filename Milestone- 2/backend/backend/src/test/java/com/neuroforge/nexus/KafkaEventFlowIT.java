package com.neuroforge.nexus;

import com.fasterxml.jackson.databind.JsonNode;
import com.jayway.jsonpath.JsonPath;
import com.neuroforge.nexus.entity.OutboxEvent;
import com.neuroforge.nexus.repository.EventLogRepository;
import com.neuroforge.nexus.repository.OutboxRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.test.context.EmbeddedKafka;
import org.springframework.test.annotation.DirtiesContext;

import java.time.Duration;
import java.util.List;

import static org.awaitility.Awaitility.await;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Integration test: events travel through a REAL (in-process, embedded) Kafka broker:
 *   API call -> outbox row -> relay -> Kafka topic -> consumer -> event log + notifications.
 * Needs no Docker, but starts a broker, so it only runs with:  mvn verify -Pintegration
 */
@SpringBootTest(properties = {
        "app.kafka.enabled=true",
        "spring.kafka.bootstrap-servers=${spring.embedded.kafka.brokers}",
        "app.outbox.poll-interval-ms=300",
        "spring.datasource.url=jdbc:h2:mem:kafkaflow;MODE=PostgreSQL;DB_CLOSE_DELAY=-1"
})
@EmbeddedKafka(partitions = 1)
@DirtiesContext
class KafkaEventFlowIT extends ApiTestSupport {

    @Autowired OutboxRepository outboxRepo;
    @Autowired EventLogRepository eventLog;
    @Autowired KafkaTemplate<String, String> kafkaTemplate;

    private int issueNotifications(String token, long issueId) throws Exception {
        String body = getAs("/api/notifications?size=100", token).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        List<Object> hits = JsonPath.read(body, "$.content[?(@.type=='ISSUE_REPORTED' && @.referenceId==" + issueId + ")]");
        return hits.size();
    }

    private long eventsOfProject(long projectId) throws Exception {
        Number n = JsonPath.read(getAs("/api/events?projectId=" + projectId, demoToken(ADMIN)).andReturn().getResponse().getContentAsString(), "$.totalElements");
        return n.longValue();
    }

    @Test
    void reportedIssueReachesTheProjectTeamThroughKafka() throws Exception {
        Fixture f = fixture("Kafka Issue Project");
        long issue = idOf(postAs("/api/issues", demoToken(DEV), obj("projectId", f.projectId(), "title", "Through Kafka", "description", "details"))
                .andExpect(status().isCreated()));

        await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> {
            assertEquals(1, issueNotifications(demoToken(PM), issue));
            assertEquals(1, issueNotifications(demoToken(TESTER), issue));
            assertEquals(1, issueNotifications(demoToken(DEVOPS), issue));
        });
        assertEquals(0, issueNotifications(demoToken(DEV), issue), "reporter is not notified");
        assertEquals(0, issueNotifications(demoToken(DEV2), issue), "non-member is not notified");
    }

    @Test
    void taskLifecycleEventsAreDeliveredAndLogged() throws Exception {
        Fixture f = fixture("Kafka Task Project");
        long task = newTask(f.sprintId(), "Event task", 3, f.devId());                          // TASK_CREATED + TASK_ASSIGNED
        patchAs("/api/tasks/" + task + "/status", demoToken(DEV), obj("status", "DONE", "source", "BOARD"))
                .andExpect(status().isOk());                                                     // TASK_STATUS_CHANGED + TASK_COMPLETED
        postAs("/api/sprints/" + f.sprintId() + "/complete", demoToken(PM), null).andExpect(status().isOk());   // SPRINT_COMPLETED

        await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> assertEquals(5, eventsOfProject(f.projectId())));
        await().atMost(Duration.ofSeconds(30)).untilAsserted(() ->
                getAs("/api/notifications?size=100", demoToken(DEV)).andExpect(
                        org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath(
                                "$.content[?(@.type=='TASK_ASSIGNED' && @.referenceId==" + task + ")]").isNotEmpty()));
    }

    @Test
    void aMessageDeliveredTwiceIsProcessedOnce() throws Exception {
        Fixture f = fixture("Kafka Duplicate Project");
        long issue = idOf(postAs("/api/issues", demoToken(TESTER), obj("projectId", f.projectId(), "title", "Duplicate delivery", "description", "d"))
                .andExpect(status().isCreated()));
        await().atMost(Duration.ofSeconds(30)).untilAsserted(() -> assertEquals(1, issueNotifications(demoToken(PM), issue)));

        OutboxEvent sent = outboxRepo.findAll().stream()
                .filter(r -> r.getEventType().equals("ISSUE_REPORTED") && r.getPayload().contains("\"issueId\":" + issue))
                .findFirst().orElseThrow();
        JsonNode payload = mapper.readTree(sent.getPayload());
        String eventId = payload.get("eventId").asText();

        kafkaTemplate.send(sent.getTopic(), sent.getMessageKey(), sent.getPayload()).get();      // the same event again, twice
        kafkaTemplate.send(sent.getTopic(), sent.getMessageKey(), sent.getPayload()).get();
        Thread.sleep(3000);                                                                       // give the consumer time to see them

        assertEquals(1, eventLog.countByEventId(eventId));
        assertEquals(1, issueNotifications(demoToken(PM), issue));
        assertEquals(1, issueNotifications(demoToken(DEV), issue));
    }
}
