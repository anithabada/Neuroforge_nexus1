import { Route, Routes } from '@angular/router';
import { ROLES, RoleConfig } from './core/role-config';
import { authGuard, guestGuard, roleGuard } from './core/guards';
import { ShellComponent } from './layout/shell.component';
import { LandingComponent } from './pages/landing.component';
import { LoginComponent } from './pages/login.component';
import { RegisterComponent } from './pages/register.component';
import { ForgotPasswordComponent } from './pages/forgot-password.component';
import { DashboardComponent } from './pages/dashboard.component';
import { UsersComponent } from './pages/users.component';
import { RolesComponent } from './pages/roles.component';
import { SettingsComponent } from './pages/settings.component';
import { ProjectsComponent } from './pages/projects.component';
import { ProjectFormComponent } from './pages/project-form.component';
import { ProjectDetailComponent } from './pages/project-detail.component';
import { TeamComponent } from './pages/team.component';
import { ProfileComponent } from './pages/profile.component';
import { SprintsComponent } from './pages/sprints.component';
import { SprintFormComponent } from './pages/sprint-form.component';
import { SprintDetailComponent } from './pages/sprint-detail.component';
import { TasksComponent } from './pages/tasks.component';
import { TaskFormComponent } from './pages/task-form.component';
import { TaskDetailComponent } from './pages/task-detail.component';
import { KanbanComponent } from './pages/kanban.component';
import { AnalyticsComponent } from './pages/analytics.component';
import { IssuesComponent } from './pages/issues.component';
import { IssueFormComponent } from './pages/issue-form.component';
import { IssueDetailComponent } from './pages/issue-detail.component';
import { NotificationsComponent } from './pages/notifications.component';
import { EventsComponent } from './pages/events.component';

/** Page key (see role-config.ts) -> what to render. */
const PAGES: Record<string, Route> = {
  overview: { component: DashboardComponent },
  users: { component: UsersComponent },
  projects: { component: ProjectsComponent, data: { mode: 'list' } },
  details: { component: ProjectsComponent, data: { mode: 'details' } },
  requirements: { component: ProjectsComponent, data: { mode: 'requirements' } },
  technology: { component: ProjectsComponent, data: { mode: 'technology' } },
  projectNew: { component: ProjectFormComponent },
  roles: { component: RolesComponent },
  settings: { component: SettingsComponent },
  team: { component: TeamComponent },
  profile: { component: ProfileComponent },
  // Milestone 2
  sprints: { component: SprintsComponent },
  tasks: { component: TasksComponent },
  kanban: { component: KanbanComponent },
  analytics: { component: AnalyticsComponent },
  issues: { component: IssuesComponent },
  events: { component: EventsComponent },
};

function childRoutes(cfg: RoleConfig): Routes {
  const routes: Routes = cfg.nav.map((n) => ({ path: n.path, ...PAGES[n.page] }));
  const canManage = cfg.role === 'ROLE_ADMIN' || cfg.role === 'ROLE_PROJECT_MANAGER';
  if (canManage) {
    if (!routes.some((r) => r.path === 'projects/new')) {
      routes.push({ path: 'projects/new', component: ProjectFormComponent });
    }
    routes.push({ path: 'projects/:id/edit', component: ProjectFormComponent });
  }
  routes.push({ path: 'projects/:id', component: ProjectDetailComponent });

  // Milestone 2 detail/form routes. Specific paths ('new', ':id/edit') come before ':id'.
  if (canManage) {
    routes.push({ path: 'sprints/new', component: SprintFormComponent });
    routes.push({ path: 'sprints/:id/edit', component: SprintFormComponent });
  }
  routes.push({ path: 'sprints/:id', component: SprintDetailComponent });
  if (canManage || cfg.role === 'ROLE_TESTER') {
    routes.push({ path: 'tasks/new', component: TaskFormComponent });      // a Tester can only report a BUG here
  }
  if (canManage) {
    routes.push({ path: 'tasks/:id/edit', component: TaskFormComponent });
  }
  routes.push({ path: 'tasks/:id', component: TaskDetailComponent });
  routes.push({ path: 'issues/new', component: IssueFormComponent });
  routes.push({ path: 'issues/:id', component: IssueDetailComponent });
  routes.push({ path: 'notifications', component: NotificationsComponent });
  routes.push({ path: '', pathMatch: 'full', redirectTo: 'overview' });
  routes.push({ path: '**', redirectTo: 'overview' });
  return routes;
}

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: LandingComponent },
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'register', component: RegisterComponent, canActivate: [guestGuard] },
  { path: 'forgot-password', component: ForgotPasswordComponent },
  // One workspace per role: /admin, /manager, /developer, /tester, /devops
  ...ROLES.map<Route>((r) => ({
    path: r.slug,
    component: ShellComponent,
    canActivate: [authGuard, roleGuard],
    data: { role: r.role },
    children: childRoutes(r),
  })),
  { path: '**', redirectTo: '' },
];
