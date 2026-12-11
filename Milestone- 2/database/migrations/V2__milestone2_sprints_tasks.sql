-- NeuroForge Nexus - Milestone 2 reference migration (PostgreSQL)
--
-- Adds sprints, tasks, comments, issues, notifications and the Kafka event tables.
-- It changes NO Milestone 1 table and deletes NO data. Every statement is idempotent (IF NOT EXISTS).
--
-- You do not have to run it: with spring.jpa.hibernate.ddl-auto=update the backend creates these same tables on
-- first start. Run it yourself (psql -U postgres -d neuroforge_nexus -f this-file) if you prefer to review and apply
-- the schema change explicitly. Either way the result is the same. Needs the Milestone 1 tables to exist first.

CREATE TABLE IF NOT EXISTS sprints (
    id          BIGSERIAL PRIMARY KEY,
    project_id  BIGINT       NOT NULL REFERENCES projects (id),
    name        VARCHAR(100) NOT NULL,
    goal        TEXT         NOT NULL,
    start_date  DATE         NOT NULL,
    end_date    DATE         NOT NULL,
    status      VARCHAR(20)  NOT NULL,                          -- PLANNED | ACTIVE | COMPLETED
    created_at  TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP    NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_sprint_dates  CHECK (end_date >= start_date),
    CONSTRAINT chk_sprint_status CHECK (status IN ('PLANNED', 'ACTIVE', 'COMPLETED'))
);
CREATE INDEX IF NOT EXISTS idx_sprints_project ON sprints (project_id);

CREATE TABLE IF NOT EXISTS tasks (
    id            BIGSERIAL PRIMARY KEY,
    project_id    BIGINT       NOT NULL REFERENCES projects (id),
    sprint_id     BIGINT       NOT NULL REFERENCES sprints (id),
    title         VARCHAR(150) NOT NULL,
    description   TEXT,
    assignee_id   BIGINT       REFERENCES users (id),            -- NULL = unassigned
    created_by    BIGINT       NOT NULL REFERENCES users (id),
    task_type     VARCHAR(20)  NOT NULL,                         -- FEATURE | BUG | TESTING | DEVOPS
    priority      VARCHAR(20)  NOT NULL,                         -- LOW | MEDIUM | HIGH | CRITICAL
    status        VARCHAR(20)  NOT NULL,                         -- TODO | IN_PROGRESS | DONE
    story_points  INTEGER      NOT NULL,
    due_date      DATE,
    completed_at  TIMESTAMP,                                     -- set when DONE, cleared when reopened
    version       BIGINT       NOT NULL DEFAULT 0,               -- optimistic locking
    created_at    TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMP    NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_task_points CHECK (story_points IN (0, 1, 2, 3, 5, 8, 13)),
    CONSTRAINT chk_task_status CHECK (status IN ('TODO', 'IN_PROGRESS', 'DONE'))
);
CREATE INDEX IF NOT EXISTS idx_tasks_project  ON tasks (project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_sprint   ON tasks (sprint_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks (assignee_id);

CREATE TABLE IF NOT EXISTS task_comments (
    id          BIGSERIAL PRIMARY KEY,
    task_id     BIGINT        NOT NULL REFERENCES tasks (id),
    author_id   BIGINT        NOT NULL REFERENCES users (id),
    body        VARCHAR(1000) NOT NULL,
    created_at  TIMESTAMP     NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_task_comments_task ON task_comments (task_id);

CREATE TABLE IF NOT EXISTS issues (
    id           BIGSERIAL PRIMARY KEY,
    project_id   BIGINT        NOT NULL REFERENCES projects (id),
    reporter_id  BIGINT        NOT NULL REFERENCES users (id),
    title        VARCHAR(50)   NOT NULL,
    description  VARCHAR(2000) NOT NULL,
    created_at   TIMESTAMP     NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_issues_project ON issues (project_id);

CREATE TABLE IF NOT EXISTS notifications (
    id               BIGSERIAL PRIMARY KEY,
    recipient_id     BIGINT       NOT NULL REFERENCES users (id),
    type             VARCHAR(40)  NOT NULL,
    message          VARCHAR(300) NOT NULL,
    project_id       BIGINT,                                      -- not a foreign key: filtered by project access
    reference_id     BIGINT,
    source_event_id  VARCHAR(36)  NOT NULL,
    is_seen          BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMP    NOT NULL DEFAULT NOW(),
    CONSTRAINT uk_notification_event_recipient UNIQUE (recipient_id, source_event_id)   -- duplicate protection
);
CREATE INDEX IF NOT EXISTS idx_notification_recipient ON notifications (recipient_id);

CREATE TABLE IF NOT EXISTS event_log (
    id            BIGSERIAL PRIMARY KEY,
    event_id      VARCHAR(36) NOT NULL,
    event_type    VARCHAR(40) NOT NULL,
    task_id       BIGINT,
    sprint_id     BIGINT,
    project_id    BIGINT,
    issue_id      BIGINT,
    actor_id      BIGINT,
    payload       TEXT,
    occurred_at   TIMESTAMP   NOT NULL,
    processed_at  TIMESTAMP   NOT NULL,
    CONSTRAINT uk_event_log_event_id UNIQUE (event_id)            -- duplicate protection
);
CREATE INDEX IF NOT EXISTS idx_event_log_project ON event_log (project_id);

CREATE TABLE IF NOT EXISTS event_outbox (
    id               BIGSERIAL PRIMARY KEY,
    event_id         VARCHAR(36)  NOT NULL,
    topic            VARCHAR(100) NOT NULL,
    message_key      VARCHAR(100) NOT NULL,
    event_type       VARCHAR(40)  NOT NULL,
    payload          TEXT         NOT NULL,
    status           VARCHAR(10)  NOT NULL,                       -- PENDING | SENT | FAILED
    attempts         INTEGER      NOT NULL DEFAULT 0,
    next_attempt_at  TIMESTAMP    NOT NULL,
    last_error       VARCHAR(500),
    created_at       TIMESTAMP    NOT NULL DEFAULT NOW(),
    sent_at          TIMESTAMP,
    CONSTRAINT uk_outbox_event_id UNIQUE (event_id)
);
CREATE INDEX IF NOT EXISTS idx_outbox_status_next ON event_outbox (status, next_attempt_at);

-- To retry an outbox event that gave up (status FAILED) after fixing the cause (for example Kafka was down):
--   UPDATE event_outbox SET status = 'PENDING', attempts = 0, next_attempt_at = NOW() WHERE status = 'FAILED';
