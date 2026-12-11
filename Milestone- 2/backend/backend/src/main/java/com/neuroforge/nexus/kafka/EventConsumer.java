package com.neuroforge.nexus.kafka;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.neuroforge.nexus.event.EventMessage;
import com.neuroforge.nexus.service.EventProcessingService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/** Reads both event topics. All business handling is in EventProcessingService. */
@Component
@ConditionalOnProperty(name = "app.kafka.enabled", havingValue = "true")
public class EventConsumer {
    private static final Logger log = LoggerFactory.getLogger(EventConsumer.class);

    private final EventProcessingService processor;
    private final ObjectMapper mapper;

    public EventConsumer(EventProcessingService processor, ObjectMapper mapper) {
        this.processor = processor;
        this.mapper = mapper;
    }

    @KafkaListener(topics = {"${app.kafka.task-topic:nexus-task-events}", "${app.kafka.issue-topic:nexus-issue-events}"},
            groupId = "${app.kafka.consumer-group:nexus-event-processor}")
    public void onMessage(String payload) {
        EventMessage message;
        try {
            message = mapper.readValue(payload, EventMessage.class);
        } catch (JsonProcessingException e) {
            // thrown on purpose: the error handler retries, then moves the message to the dead-letter topic
            throw new IllegalArgumentException("Malformed event message", e);
        }
        boolean processed = processor.process(message);
        log.info("Event {} ({}) {}", message.eventId(), message.eventType(), processed ? "processed" : "skipped as duplicate");
    }
}
