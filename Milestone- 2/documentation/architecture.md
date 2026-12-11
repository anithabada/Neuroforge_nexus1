# Architecture - Milestone 1

```
Browser (Angular, :4200)
   |  /api/*  (dev proxy)           Authorization: Bearer <JWT>
   v
Spring Boot (:8080)
   JwtAuthFilter -> SecurityFilterChain -> Controller (@PreAuthorize)
                                         -> Service (rules + ownership)
                                         -> Repository (JPA)
   v
PostgreSQL  (roles, users, projects, project_members)
```

## Design decisions
- **One modular Spring Boot application**, not microservices, as requested for Milestone 1. Packages are split by layer and can later be split by domain (users, projects, sprints, pipelines).
- **JWT, stateless sessions.** The filter reloads the user per request so role/status changes apply instantly.
- **One role per user** (`users.role_id`) instead of a `user_roles` join table. Simpler, and matches "five distinct roles". A join table can replace it later without touching the API.
- **Server-side authorization** everywhere: `@PreAuthorize` for role gates, service-level checks for ownership/membership. Angular guards only improve navigation.
- **Added field `projects.requirements`** (not in the original column list) so the Tester's "Project Requirements" page has real content.
- **Password recovery** is Admin-assisted (Admin resets the password in User Management) because email delivery is out of scope.
- **Demo data** is created only when `DEMO_PASSWORD` is set and no users exist.

## Database
```
roles(id, role_name UNIQUE)
users(id, full_name, email UNIQUE, password[bcrypt], enabled, role_id -> roles, created_at, updated_at)
projects(id, project_name, description, project_type, start_date, end_date, priority, status,
         technology_stack, requirements, project_manager_id -> users, created_at, updated_at)
project_members(id, project_id -> projects, user_id -> users, UNIQUE(project_id, user_id))
```

## Frontend structure
`core/` (models, auth, api, guards, interceptor, role-config) - `layout/` (shell with role sidebar) - `shared/` (icons, badges, pager, confirm dialog) - `pages/` (landing, auth, dashboards, users, roles, settings, projects, project form/detail, team, profile).
