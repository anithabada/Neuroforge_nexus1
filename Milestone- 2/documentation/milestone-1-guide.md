# Milestone 1 Guide

## Permission matrix (enforced by the backend)
| Action | Admin | PM | Developer | Tester | DevOps |
|---|---|---|---|---|---|
| Manage users, roles, status | Yes | - | - | - | - |
| Platform statistics | Yes | - | - | - | - |
| Create project | Yes | Yes | - | - | - |
| Edit / delete project | All | Own | - | - | - |
| Add / remove members | All | Own | - | - | - |
| View projects | All | Own | Assigned | Assigned | Assigned |
| Update own profile | Yes | Yes | Yes | Yes | Yes |

## Manual test checklist (mirrors the 16 required checks)
1. Register a new user -> lands on login; log in -> Developer workspace.
2. Register the same email again -> "already exists".
3. Log in as each demo account -> correct workspace and sidebar.
4. Wrong password -> "Invalid email or password".
5. Admin: add user, edit user, reset password, change role, deactivate (that user can no longer log in).
6. Admin: edit and delete a project (confirmation dialog).
7. PM: create project with team, edit it, add/remove a member, delete it.
8. Developer/Tester/DevOps: only assigned projects visible; no create/edit/delete buttons.
9. As Developer open `/admin/overview` -> redirected to `/developer/overview`.
10. Call `DELETE /api/projects/1` with a Tester token (curl/Postman) -> 403.
11. Call `GET /api/projects` without a token -> 401.
12. Logout -> back to login; browser Back cannot open protected pages.

## Known limits / assumptions
- No email: password recovery is done by an Admin.
- A Project Manager can delete their own projects (the functional list asks for it).
- One role per user.
- Screenshots were not captured automatically; add yours to `screenshots/`.
