package com.neuroforge.nexus.kafka;

import com.neuroforge.nexus.entity.OutboxEvent;
import com.neuroforge.nexus.entity.OutboxStatus;
import com.neuroforge.nexus.repository.OutboxRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.domain.PageRequest;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/**
 * Publishes pending outbox rows to Kafka, oldest first. A row is marked SENT only after the broker acknowledges it.
 * On a failure the batch stops (keeping order) and the row is retried later with backoff. If the application stops
 * between the acknowledgement and marking the row, the event is sent again: the consumer ignores such duplicates.
 * Designed for a single backend instance; several instances would need row locking.
 */
@Component
@ConditionalOnProperty(name = "app.kafka.enabled", havingValue = "true")
public class OutboxRelay {
    private static final Logger log = LoggerFactory.getLogger(OutboxRelay.class);

    private final OutboxRepository outbox;
    private final OutboxService outboxService;
    private final KafkaTemplate<String, String> kafka;
    private final int batchSize;
    private final int retentionDays;

    public OutboxRelay(OutboxRepository outbox, OutboxService outboxService, KafkaTemplate<String, String> kafka,
                       @Value("${app.outbox.batch-size:50}") int batchSize,
                       @Value("${app.outbox.retention-days:7}") int retentionDays) {
        this.outbox = outbox;
        this.outboxService = outboxService;
        this.kafka = kafka;
        this.batchSize = batchSize;
        this.retentionDays = retentionDays;
    }

    @Scheduled(fixedDelayString = "${app.outbox.poll-interval-ms:2000}")
    public void publishPending() {
        List<OutboxEvent> due = outbox.findByStatusAndNextAttemptAtLessThanEqualOrderByIdAsc(
                OutboxStatus.PENDING, LocalDateTime.now(), PageRequest.of(0, batchSize));
        for (OutboxEvent event : due) {
            try {
                kafka.send(event.getTopic(), event.getMessageKey(), event.getPayload()).get(5, TimeUnit.SECONDS);
                outboxService.markSent(event.getId());
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return;
            } catch (ExecutionException | TimeoutException | RuntimeException e) {
                outboxService.recordFailure(event.getId(), e.getClass().getSimpleName() + ": " + e.getMessage());
                return;
            }
        }
    }

    /** Sent rows are only kept for a while; failed and pending rows are never deleted automatically. */
    @Scheduled(fixedDelay = 3_600_000L, initialDelay = 60_000L)
    public void cleanUp() {
        int removed = outbox.deleteByStatusAndSentAtBefore(OutboxStatus.SENT, LocalDateTime.now().minusDays(retentionDays));
        if (removed > 0) {
            log.info("Removed {} sent outbox rows older than {} days", removed, retentionDays);
        }
    }
}
