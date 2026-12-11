-- NeuroForge Nexus - LOCAL DEMO DATA ONLY.
-- Run AFTER database/schema.sql (or after the backend has started once so the tables exist).
-- Demo password for every account below: Nexus@2026  (stored only as a BCrypt hash via pgcrypto).
-- Skip this file if you set DEMO_PASSWORD in .env - the backend then seeds the same accounts for you.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO roles (role_name) VALUES
    ('ROLE_ADMIN'), ('ROLE_PROJECT_MANAGER'), ('ROLE_DEVELOPER'), ('ROLE_TESTER'), ('ROLE_DEVOPS_ENGINEER')
ON CONFLICT (role_name) DO NOTHING;

INSERT INTO users (full_name, email, password, enabled, role_id)
SELECT v.full_name, v.email, crypt('Nexus@2026', gen_salt('bf', 10)), TRUE, r.id
FROM (VALUES
    ('Alex Admin',      'admin@neuroforge.local',      'ROLE_ADMIN'),
    ('Maya Manager',    'manager@neuroforge.local',    'ROLE_PROJECT_MANAGER'),
    ('Dev Kumar',       'developer@neuroforge.local',  'ROLE_DEVELOPER'),
    ('Priya Developer', 'developer2@neuroforge.local', 'ROLE_DEVELOPER'),
    ('Tina Tester',     'tester@neuroforge.local',     'ROLE_TESTER'),
    ('Omar DevOps',     'devops@neuroforge.local',     'ROLE_DEVOPS_ENGINEER')
) AS v(full_name, email, role_name)
JOIN roles r ON r.role_name = v.role_name
ON CONFLICT (email) DO NOTHING;

INSERT INTO projects (project_name, description, project_type, start_date, end_date, priority, status,
                      technology_stack, requirements, project_manager_id)
SELECT p.* FROM (
  SELECT 'College Management System'::varchar AS n,
         'Manage students, courses, attendance and results for a college.'::text AS d,
         'Web Application'::varchar AS t, CURRENT_DATE - 20 AS s, CURRENT_DATE + 60 AS e,
         'HIGH'::varchar AS pr, 'ACTIVE'::varchar AS st, 'Angular, Spring Boot, PostgreSQL'::varchar AS tech,
         E'1. Students can register and log in.\n2. Admin can create courses.\n3. Faculty can mark attendance.\n4. Students can view results.'::text AS req,
         (SELECT id FROM users WHERE email = 'manager@neuroforge.local') AS m
  UNION ALL
  SELECT 'E-Commerce Application', 'Online store with catalogue, cart, checkout and order tracking.',
         'Web Application', CURRENT_DATE - 5, CURRENT_DATE + 90, 'MEDIUM', 'PLANNING', 'React, Node.js, MongoDB',
         E'1. Browse products.\n2. Add to cart.\n3. Pay securely.\n4. Track orders.',
         (SELECT id FROM users WHERE email = 'manager@neuroforge.local')
  UNION ALL
  SELECT 'Hospital Management Platform', 'Patient records, appointments and billing for a multi-branch hospital.',
         'Enterprise Platform', CURRENT_DATE - 60, CURRENT_DATE - 2, 'CRITICAL', 'COMPLETED',
         'Java, Spring Boot, PostgreSQL, Docker',
         E'1. Register patients.\n2. Book appointments.\n3. Generate invoices.',
         (SELECT id FROM users WHERE email = 'manager@neuroforge.local')
) p
WHERE NOT EXISTS (SELECT 1 FROM projects x WHERE x.project_name = p.n);

INSERT INTO project_members (project_id, user_id)
SELECT pr.id, u.id
FROM (VALUES
    ('College Management System',   'developer@neuroforge.local'),
    ('College Management System',   'developer2@neuroforge.local'),
    ('College Management System',   'tester@neuroforge.local'),
    ('College Management System',   'devops@neuroforge.local'),
    ('E-Commerce Application',      'developer@neuroforge.local'),
    ('E-Commerce Application',      'tester@neuroforge.local'),
    ('Hospital Management Platform','developer2@neuroforge.local'),
    ('Hospital Management Platform','tester@neuroforge.local'),
    ('Hospital Management Platform','devops@neuroforge.local')
) AS v(project_name, email)
JOIN projects pr ON pr.project_name = v.project_name
JOIN users u ON u.email = v.email
ON CONFLICT (project_id, user_id) DO NOTHING;
