package com.neuroforge.nexus.kafka;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neuroforge.nexus.entity.OutboxEvent;
import com.neuroforge.nexus.entity.OutboxStatus;
import com.neuroforge.nexus.event.EventMessage;
import com.neuroforge.nexus.repository.OutboxRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * Transactional outbox. enqueue() must run inside the caller's transaction (Propagation.MANDATORY): the event row is
 * committed together with the business change, or not at all. The OutboxRelay publishes the rows to Kafka afterwards.
 */
@Service
public class OutboxService {
    private static final Logger log = LoggerFactory.getLogger(OutboxService.class);
    /** Seconds to wait before attempt n+1: 5, 15, 60, then every 300. */
    private static final long[] BACKOFF_SECONDS = {5, 15, 60, 300};

    private final OutboxRepository outbox;
    private final ObjectMapper mapper;
    private final boolean enabled;
    private final String taskTopic;
    private final String issueTopic;
    private final int maxAttempts;

    public OutboxService(OutboxRepository outbox, ObjectMapper mapper,
                         @Value("${app.kafka.enabled:true}") boolean enabled,
                         @Value("${app.kafka.task-topic:nexus-task-events}") String taskTopic,
                         @Value("${app.kafka.issue-topic:nexus-issue-events}") String issueTopic,
                         @Value("${app.outbox.max-attempts:10}") int maxAttempts) {
        this.outbox = outbox;
        this.mapper = mapper;
        this.enabled = enabled;
        this.taskTopic = taskTopic;
        this.issueTopic = issueTopic;
        this.maxAttempts = maxAttempts;
    }

    /** With Kafka switched off no event is produced at all (and therefore no notification). */
    @Transactional(propagation = Propagation.MANDATORY)
    public void enqueue(EventMessage message) {
        if (!enabled) {
            return;
        }
        OutboxEvent row = new OutboxEvent();
        row.setEventId(message.eventId());
        row.setTopic(message.eventType().isIssueEvent() ? issueTopic : taskTopic);
        row.setMessageKey(message.partitionKey());
        row.setEventType(message.eventType().name());
        try {
            row.setPayload(mapper.writeValueAsString(message));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Could not serialise event " + message.eventId(), e);
        }
        row.setStatus(OutboxStatus.PENDING);
        outbox.save(row);
    }

    @Transactional
    public void markSent(Long id) {
        outbox.findById(id).ifPresent(row -> {
            row.setStatus(OutboxStatus.SENT);
            row.setSentAt(LocalDateTime.now());
            row.setLastError(null);
            outbox.save(row);
        });
    }

    /** Records a failed publish: schedules the next attempt, or gives up after max-attempts (status FAILED). */
    @Transactional
    public void recordFailure(Long id, String error) {
        outbox.findById(id).ifPresent(row -> {
            int attempts = row.getAttempts() + 1;
            row.setAttempts(attempts);
            row.setLastError(error == null ? "unknown error" : error.substring(0, Math.min(error.length(), 500)));
            if (attempts >= maxAttempts) {
                row.setStatus(OutboxStatus.FAILED);
                log.error("Outbox event {} ({}) permanently failed after {} attempts: {}", row.getEventId(), row.getEventType(), attempts, row.getLastError());
            } else {
                long delay = BACKOFF_SECONDS[Math.min(attempts - 1, BACKOFF_SECONDS.length - 1)];
                row.setNextAttemptAt(LocalDateTime.now().plusSeconds(delay));
                log.warn("Outbox event {} publish failed (attempt {}), retrying in {}s: {}", row.getEventId(), attempts, delay, row.getLastError());
            }
            outbox.save(row);
        });
    }
}
