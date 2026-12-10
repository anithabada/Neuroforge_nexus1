# NeuroForge Nexus - Frontend

Angular 18, standalone components, signals, reactive forms.

```bash
npm install
npm start        # http://localhost:4200 (proxies /api to http://localhost:8080)
npm run build    # production build in dist/neuroforge-nexus
```

## How roles map to screens
`src/app/core/role-config.ts` defines each role's workspace URL (`/admin`, `/manager`, `/developer`, `/tester`, `/devops`) and sidebar menu.
`src/app/app.routes.ts` builds one guarded route tree per role from that file. `authGuard` blocks anonymous users, `roleGuard` sends a user back to their own workspace if they open another role's URL.
These guards are a convenience only; the **backend** enforces every permission.

## Production note
The app calls relative URLs (`/api/...`). Serve the built files and the backend behind one host (for example nginx forwarding `/api` to Spring Boot), or change the URLs in `src/app/core/api.service.ts` and `auth.service.ts`.
