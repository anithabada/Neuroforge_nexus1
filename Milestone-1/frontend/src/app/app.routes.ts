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
