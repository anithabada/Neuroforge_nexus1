package com.neuroforge.nexus;

import com.neuroforge.nexus.entity.*;
import com.neuroforge.nexus.event.EventMessage;
import com.neuroforge.nexus.kafka.EventConsumer;
import com.neuroforge.nexus.kafka.OutboxRelay;
import com.neuroforge.nexus.kafka.OutboxService;
import com.neuroforge.nexus.repository.*;
import com.neuroforge.nexus.service.EventProcessingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.SendResult;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/**
 * Transactional outbox, relay retry/backoff, and the consumer's duplicate protection. A mocked KafkaTemplate stands in
 * for the broker, so these run without Kafka. (Delivery through a real broker is covered by KafkaEventFlowIT.)
 */
class OutboxAndEventProcessingTests extends ApiTestSupport {   // shares the cached Spring context (and database) with the other API tests

    @Autowired OutboxRepository outboxRepo;
    @Autowired OutboxService managedOutboxService;   // the Spring bean (transactional proxy)
    @Autowired TransactionTemplate tx;
    @Autowired EventProcessingService processor;
    @Autowired EventLogRepository eventLog;
    @Autowired NotificationRepository notifications;
    @Autowired UserRepository users;
    @Autowired ProjectRepository projects;
    @Autowired IssueRepository issues;

    private KafkaTemplate<String, String> kafka;
    private OutboxService outboxService;     // enabled, 3 attempts
    private OutboxRelay relay;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() {
        outboxRepo.deleteAll();
        kafka = (KafkaTemplate<String, String>) Mockito.mock(KafkaTemplate.class);
        outboxService = new OutboxService(outboxRepo, mapper, true, "t-topic", "i-topic", 3);
        relay = new OutboxRelay(outboxRepo, outboxService, kafka, 50, 7);
    }

    private EventMessage taskEvent() {
        return new EventMessage(UUID.randomUUID().toString(), EventType.TASK_UPDATED, 1L, 1L, 1L, null, 1L, null, null, null, null, Instant.now());
    }

    private EventMessage issueMessage(long issueId, long projectId, long reporterId) {
        return new EventMessage(UUID.randomUUID().toString(), EventType.ISSUE_REPORTED, null, null, projectId, issueId, reporterId, null, null, null, null, Instant.now());
    }

    private OutboxEvent rowOf(EventMessage m) {
        return outboxRepo.findAll().stream().filter(r -> r.getEventId().equals(m.eventId())).findFirst().orElseThrow();
    }

    private void sendSucceeds() {
        when(kafka.send(anyString(), anyString(), anyString()))
                .thenReturn(CompletableFuture.<SendResult<String, String>>completedFuture(null));
    }

    private void sendFails() {
        when(kafka.send(anyString(), anyString(), anyString()))
                .thenReturn(CompletableFuture.<SendResult<String, String>>failedFuture(new RuntimeException("broker down")));
    }

    private void makeDueNow(OutboxEvent row) {
        OutboxEvent fresh = outboxRepo.findById(row.getId()).orElseThrow();
        fresh.setNextAttemptAt(LocalDateTime.now().minusSeconds(1));
        outboxRepo.save(fresh);
    }

    // ---------------------------------------------------------------------------------------------------
    // Outbox: written in the business transaction
    // ---------------------------------------------------------------------------------------------------

    @Test
    void eventIsStoredPendingInTheSameTransaction() throws Exception {
        EventMessage m = taskEvent();
        tx.executeWithoutResult(s -> outboxService.enqueue(m));

        OutboxEvent row = rowOf(m);
        assertEquals(OutboxStatus.PENDING, row.getStatus());
        assertEquals("t-topic", row.getTopic());
        assertEquals("task-1", row.getMessageKey());
        assertEquals(EventType.TASK_UPDATED.name(), row.getEventType());
        assertEquals(m.eventId(), mapper.readValue(row.getPayload(), EventMessage.class).eventId());
    }

    @Test
    void issueEventsGoToTheIssueTopicWithTheProjectAsKey() {
        EventMessage m = issueMessage(5L, 9L, 2L);
        tx.executeWithoutResult(s -> outboxService.enqueue(m));
        OutboxEvent row = rowOf(m);
        assertEquals("i-topic", row.getTopic());
        assertEquals("project-9", row.getMessageKey());
    }

    @Test
    void rolledBackBusinessTransactionLeavesNoEvent() {
        EventMessage m = taskEvent();
        assertThrows(IllegalStateException.class, () -> tx.executeWithoutResult(s -> {
            outboxService.enqueue(m);
            throw new IllegalStateException("business operation failed");
        }));
        assertTrue(outboxRepo.findAll().stream().noneMatch(r -> r.getEventId().equals(m.eventId())));
    }

    @Test
    void enqueueRefusesToRunOutsideATransaction() {
        // Propagation.MANDATORY only applies to the Spring-managed proxy, not to the hand-built instances used elsewhere
        assertThrows(IllegalTransactionStateException.class, () -> managedOutboxService.enqueue(taskEvent()));
    }

    @Test
    void disabledServiceStoresNothing() {
        OutboxService off = new OutboxService(outboxRepo, mapper, false, "t", "i", 3);
        tx.executeWithoutResult(s -> off.enqueue(taskEvent()));
        assertEquals(0, outboxRepo.count());
    }

    // ---------------------------------------------------------------------------------------------------
    // Relay: publish, retry with backoff, give up, keep order
    // ---------------------------------------------------------------------------------------------------

    @Test
    void relayMarksEventSentOnlyAfterBrokerAcknowledgement() {
        EventMessage m = taskEvent();
        tx.executeWithoutResult(s -> outboxService.enqueue(m));
        sendSucceeds();

        relay.publishPending();

        verify(kafka, times(1)).send(eq("t-topic"), eq("task-1"), anyString());
        OutboxEvent row = rowOf(m);
        assertEquals(OutboxStatus.SENT, row.getStatus());
        assertNotNull(row.getSentAt());
    }

    @Test
    void brokerFailureKeepsTheEventPendingAndRetriesLaterWithBackoff() {
        EventMessage m = taskEvent();
        tx.executeWithoutResult(s -> outboxService.enqueue(m));
        sendFails();

        relay.publishPending();

        OutboxEvent row = rowOf(m);
        assertEquals(OutboxStatus.PENDING, row.getStatus());
        assertEquals(1, row.getAttempts());
        assertTrue(row.getLastError().contains("broker down"));
        assertTrue(row.getNextAttemptAt().isAfter(LocalDateTime.now().plusSeconds(3)), "next attempt is scheduled in the future");

        relay.publishPending();                                    // not due yet: no second attempt
        verify(kafka, times(1)).send(anyString(), anyString(), anyString());

        sendSucceeds();                                            // broker is back and the retry time has passed
        makeDueNow(row);
        relay.publishPending();
        assertEquals(OutboxStatus.SENT, rowOf(m).getStatus());
    }

    @Test
    void relayGivesUpAfterMaximumAttempts() {
        EventMessage m = taskEvent();
        tx.executeWithoutResult(s -> outboxService.enqueue(m));
        sendFails();

        for (int i = 0; i < 3; i++) {
            makeDueNow(rowOf(m));
            relay.publishPending();
        }
        OutboxEvent row = rowOf(m);
        assertEquals(OutboxStatus.FAILED, row.getStatus());
        assertEquals(3, row.getAttempts());

        makeDueNow(row);
        relay.publishPending();                                    // FAILED rows are not retried automatically
        verify(kafka, times(3)).send(anyString(), anyString(), anyString());
    }

    @Test
    void relayStopsAtTheFirstFailureSoEventsStayInOrder() {
        EventMessage first = taskEvent();
        EventMessage second = taskEvent();
        tx.executeWithoutResult(s -> {
            outboxService.enqueue(first);
            outboxService.enqueue(second);
        });
        sendFails();

        relay.publishPending();

        verify(kafka, times(1)).send(anyString(), anyString(), anyString());     // the second event was not attempted
        assertEquals(1, rowOf(first).getAttempts());
        assertEquals(0, rowOf(second).getAttempts());
    }

    // ---------------------------------------------------------------------------------------------------
    // Consumer: JSON in, duplicates ignored
    // ---------------------------------------------------------------------------------------------------

    @Test
    void consumerProcessesTheOutboxPayloadAndIgnoresADuplicateDelivery() throws Exception {
        Project project = projects.findAll().stream().filter(p -> p.getProjectName().equals("College Management System")).findFirst().orElseThrow();
        User reporter = users.findByEmailIgnoreCase("developer@neuroforge.local").orElseThrow();
        Issue issue = new Issue();                                // a real issue row for the consumer to look up
        issue.setProject(project);
        issue.setReporter(reporter);
        issue.setTitle("Consumer test issue");
        issue.setDescription("d");
        Issue saved = issues.save(issue);
        EventMessage m = issueMessage(saved.getId(), project.getId(), reporter.getId());
        String json = mapper.writeValueAsString(m);

        EventConsumer consumer = new EventConsumer(processor, mapper);
        consumer.onMessage(json);
        consumer.onMessage(json);                                  // Kafka / the outbox delivered it twice

        assertEquals(1, eventLog.countByEventId(m.eventId()));
        long notificationsForPm = notifications.findAll().stream()
                .filter(n -> m.eventId().equals(n.getSourceEventId()) && n.getRecipient().getEmail().equals("manager@neuroforge.local")).count();
        assertEquals(1, notificationsForPm);
    }

    @Test
    void malformedMessagesAreRejectedSoTheErrorHandlerCanRetryAndDeadLetterThem() {
        EventConsumer consumer = new EventConsumer(processor, mapper);
        assertThrows(IllegalArgumentException.class, () -> consumer.onMessage("{this is not json"));
    }

}
