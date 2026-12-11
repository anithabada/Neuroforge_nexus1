# API Documentation

Base URL `http://localhost:8080`. Send `Authorization: Bearer <token>` on everything except `/api/auth/*`.
Errors: `{ "timestamp", "status", "error", "message", "path", "details": { field: message } }`.

## Auth
| Method | Path | Body | Result |
|---|---|---|---|
| POST | /api/auth/register | `{fullName, email, password, confirmPassword}` | 201 user (role always ROLE_DEVELOPER); 409 duplicate email; 400 validation |
| POST | /api/auth/login | `{email, password}` | 200 `{token, user}`; 401 invalid credentials; 403 deactivated |

Password rule: 8-64 chars with upper case, lower case, digit and symbol.

## Users (Admin only unless noted)
| Method | Path | Notes |
|---|---|---|
| GET | /api/users?q=&role=&page=&size= | `role` e.g. `ROLE_TESTER`; paged |
| GET | /api/users/assignable | **Admin or Project Manager**: active Developers/Testers/DevOps |
| GET | /api/users/{id} | |
| POST | /api/users | `{fullName, email, password, role}` |
| PUT | /api/users/{id} | `{fullName, email, password?}` (password resets it) |
| PATCH | /api/users/{id}/status | `{enabled}`; cannot deactivate yourself |
| PATCH | /api/users/{id}/role | `{role}`; cannot change own role; blocked if user manages projects |

## Projects
| Method | Path | Who |
|---|---|---|
| GET | /api/projects?q=&status=&page=&size= | Admin: all. PM: own. Others: assigned |
| GET | /api/projects/{id} | Admin, owner PM, members (else 403) |
| POST | /api/projects | Admin, PM (PM becomes manager; Admin sends `managerId`) |
| PUT | /api/projects/{id} | Admin, owner PM. `memberIds` (if sent) replaces the team |
| DELETE | /api/projects/{id} | Admin, owner PM |
| GET | /api/projects/{id}/members | anyone with access |
| POST | /api/projects/{id}/members | `{userId}`; Admin, owner PM |
| DELETE | /api/projects/{id}/members/{userId} | Admin, owner PM |

Project body: `{projectName, description, projectType, startDate, endDate, technologyStack, priority(LOW|MEDIUM|HIGH|CRITICAL), status(PLANNING|ACTIVE|ON_HOLD|COMPLETED), requirements?, managerId?, memberIds?}`

## Dashboards
`GET /api/dashboard/{admin|manager|developer|tester|devops}` - each only for its own role (403 otherwise).

## Profile
`GET /api/profile`, `PUT /api/profile` with `{fullName, currentPassword?, newPassword?}`.
