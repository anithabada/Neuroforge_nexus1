import { RoleName } from './models';

export interface NavItem { label: string; path: string; icon: string; page: string; }
export interface RoleConfig { role: RoleName; slug: string; label: string; tagline: string; nav: NavItem[]; }

// Every navigation item has BOTH an icon and a text label. Paths, labels and roles of Milestone 1 are unchanged.
const overview: NavItem = { label: 'Overview', path: 'overview', icon: 'layout-dashboard', page: 'overview' };
const profile: NavItem = { label: 'Profile', path: 'profile', icon: 'user', page: 'profile' };
const details: NavItem = { label: 'Project Details', path: 'project-details', icon: 'file', page: 'details' };

// Milestone 2
const sprints: NavItem = { label: 'Sprints', path: 'sprints', icon: 'calendar-days', page: 'sprints' };
const kanban: NavItem = { label: 'Kanban Board', path: 'kanban', icon: 'kanban', page: 'kanban' };
const issues: NavItem = { label: 'Issues', path: 'issues', icon: 'alert-circle', page: 'issues' };
const events: NavItem = { label: 'Kafka Events', path: 'events', icon: 'workflow', page: 'events' };
const manageTasks: NavItem = { label: 'Tasks', path: 'tasks', icon: 'list-todo', page: 'tasks' };
const myTasks: NavItem = { label: 'My Tasks', path: 'tasks', icon: 'list-todo', page: 'tasks' };
const analytics: NavItem = { label: 'Analytics', path: 'analytics', icon: 'chart-combined', page: 'analytics' };
const progress: NavItem = { label: 'Sprint Progress', path: 'analytics', icon: 'chart-combined', page: 'analytics' };

export const ROLES: RoleConfig[] = [
  {
    role: 'ROLE_ADMIN', slug: 'admin', label: 'Admin', tagline: 'Control users, roles and every project.',
    nav: [
      overview,
      { label: 'User Management', path: 'users', icon: 'users', page: 'users' },
      { label: 'Project Management', path: 'projects', icon: 'folder-kanban', page: 'projects' },
      sprints, manageTasks, kanban, analytics, issues, events,
      { label: 'Role & Permissions', path: 'roles', icon: 'shield', page: 'roles' },
      { label: 'Settings', path: 'settings', icon: 'settings', page: 'settings' },
    ],
  },
  {
    role: 'ROLE_PROJECT_MANAGER', slug: 'manager', label: 'Project Manager', tagline: 'Plan projects and build your team.',
    nav: [
      overview,
      { label: 'My Projects', path: 'projects', icon: 'folder-kanban', page: 'projects' },
      { label: 'Create Project', path: 'projects/new', icon: 'plus', page: 'projectNew' },
      sprints, manageTasks, kanban, analytics, issues,
      { label: 'Team Members', path: 'team', icon: 'users', page: 'team' },
      events,
      profile,
    ],
  },
  {
    role: 'ROLE_DEVELOPER', slug: 'developer', label: 'Developer', tagline: 'See what you are building and with whom.',
    nav: [overview, { label: 'My Projects', path: 'projects', icon: 'folder-kanban', page: 'projects' }, details, sprints, myTasks, kanban, progress, issues, profile],
  },
  {
    role: 'ROLE_TESTER', slug: 'tester', label: 'Tester', tagline: 'Know what to test and what it should do.',
    nav: [
      overview,
      { label: 'Assigned Projects', path: 'projects', icon: 'folder-kanban', page: 'projects' },
      { label: 'Project Requirements', path: 'requirements', icon: 'clipboard', page: 'requirements' },
      details, sprints, myTasks, kanban, progress, issues, profile,
    ],
  },
  {
    role: 'ROLE_DEVOPS_ENGINEER', slug: 'devops', label: 'DevOps Engineer', tagline: 'Know what you will build, ship and run.',
    nav: [
      overview,
      { label: 'Assigned Projects', path: 'projects', icon: 'folder-kanban', page: 'projects' },
      details,
      { label: 'Technology Information', path: 'technology', icon: 'server', page: 'technology' },
      sprints, myTasks, kanban, progress, issues, profile,
    ],
  },
];

export const roleConfig = (role: RoleName): RoleConfig => ROLES.find((r) => r.role === role)!;
