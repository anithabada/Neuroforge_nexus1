package com.neuroforge.nexus.kafka;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.listener.DeadLetterPublishingRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.util.backoff.FixedBackOff;

/**
 * Kafka topics and consumer error handling. Only active when app.kafka.enabled=true.
 * A message that still fails after 3 retries goes to "<topic>.DLT" instead of blocking the partition.
 */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "app.kafka.enabled", havingValue = "true")
public class KafkaConfig {
    private static final int PARTITIONS = 3;

    @Bean
    NewTopic taskEventsTopic(@Value("${app.kafka.task-topic:nexus-task-events}") String name) {
        return TopicBuilder.name(name).partitions(PARTITIONS).replicas(1).build();
    }

    @Bean
    NewTopic issueEventsTopic(@Value("${app.kafka.issue-topic:nexus-issue-events}") String name) {
        return TopicBuilder.name(name).partitions(PARTITIONS).replicas(1).build();
    }

    @Bean
    NewTopic taskEventsDeadLetterTopic(@Value("${app.kafka.task-topic:nexus-task-events}") String name) {
        return TopicBuilder.name(name + ".DLT").partitions(PARTITIONS).replicas(1).build();
    }

    @Bean
    NewTopic issueEventsDeadLetterTopic(@Value("${app.kafka.issue-topic:nexus-issue-events}") String name) {
        return TopicBuilder.name(name + ".DLT").partitions(PARTITIONS).replicas(1).build();
    }

    @Bean
    DefaultErrorHandler kafkaErrorHandler(KafkaTemplate<String, String> template) {
        return new DefaultErrorHandler(new DeadLetterPublishingRecoverer(template), new FixedBackOff(1000L, 3L));
    }
}
