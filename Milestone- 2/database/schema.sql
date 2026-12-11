-- NeuroForge Nexus - Milestone 1 schema (PostgreSQL)
-- Optional: the backend creates/updates these tables automatically (spring.jpa.hibernate.ddl-auto=update).
-- Run this file if you prefer to create the schema yourself first.

CREATE TABLE IF NOT EXISTS roles (
    id          BIGSERIAL PRIMARY KEY,
    role_name   VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS users (
    id          BIGSERIAL PRIMARY KEY,
    full_name   VARCHAR(100) NOT NULL,
    email       VARCHAR(150) NOT NULL UNIQUE,
    password    VARCHAR(100) NOT NULL,              -- BCrypt hash
    enabled     BOOLEAN      NOT NULL DEFAULT TRUE,
    role_id     BIGINT       NOT NULL REFERENCES roles (id),
    created_at  TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS projects (
    id                  BIGSERIAL PRIMARY KEY,
    project_name        VARCHAR(150) NOT NULL,
    description         TEXT         NOT NULL,
    project_type        VARCHAR(80)  NOT NULL,
    start_date          DATE         NOT NULL,
    end_date            DATE         NOT NULL,
    priority            VARCHAR(20)  NOT NULL,       -- LOW | MEDIUM | HIGH | CRITICAL
    status              VARCHAR(20)  NOT NULL,       -- PLANNING | ACTIVE | ON_HOLD | COMPLETED
    technology_stack    VARCHAR(500) NOT NULL,
    requirements        TEXT,
    project_manager_id  BIGINT       NOT NULL REFERENCES users (id),
    created_at          TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMP    NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_project_dates CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS project_members (
    id          BIGSERIAL PRIMARY KEY,
    project_id  BIGINT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
    user_id     BIGINT NOT NULL REFERENCES users (id),
    CONSTRAINT uk_project_member UNIQUE (project_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_projects_manager ON projects (project_manager_id);
CREATE INDEX IF NOT EXISTS idx_members_user ON project_members (user_id);

INSERT INTO roles (role_name) VALUES
    ('ROLE_ADMIN'), ('ROLE_PROJECT_MANAGER'), ('ROLE_DEVELOPER'), ('ROLE_TESTER'), ('ROLE_DEVOPS_ENGINEER')
ON CONFLICT (role_name) DO NOTHING;
