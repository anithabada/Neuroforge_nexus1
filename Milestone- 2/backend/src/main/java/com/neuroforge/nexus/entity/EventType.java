package com.neuroforge.nexus.entity;

/** Every business event published to Kafka. */
public enum EventType {
    TASK_CREATED, TASK_UPDATED, TASK_ASSIGNED, TASK_STATUS_CHANGED, TASK_COMPLETED, SPRINT_COMPLETED, ISSUE_REPORTED;

    public boolean isIssueEvent() {
        return this == ISSUE_REPORTED;
    }
}
