import { RoleName } from './models';

export interface NavItem { label: string; path: string; icon: string; page: string; }
export interface RoleConfig { role: RoleName; slug: string; label: string; tagline: string; nav: NavItem[]; }

const overview: NavItem = { label: 'Overview', path: 'overview', icon: 'grid', page: 'overview' };
const profile: NavItem = { label: 'Profile', path: 'profile', icon: 'user', page: 'profile' };
const details: NavItem = { label: 'Project Details', path: 'project-details', icon: 'file', page: 'details' };

export const ROLES: RoleConfig[] = [
  {
    role: 'ROLE_ADMIN', slug: 'admin', label: 'Admin', tagline: 'Control users, roles and every project.',
    nav: [
      overview,
      { label: 'User Management', path: 'users', icon: 'users', page: 'users' },
      { label: 'Project Management', path: 'projects', icon: 'folder', page: 'projects' },
      { label: 'Role & Permissions', path: 'roles', icon: 'shield', page: 'roles' },
      { label: 'Settings', path: 'settings', icon: 'settings', page: 'settings' },
    ],
  },
  {
    role: 'ROLE_PROJECT_MANAGER', slug: 'manager', label: 'Project Manager', tagline: 'Plan projects and build your team.',
    nav: [
      overview,
      { label: 'My Projects', path: 'projects', icon: 'folder', page: 'projects' },
      { label: 'Create Project', path: 'projects/new', icon: 'plus', page: 'projectNew' },
      { label: 'Team Members', path: 'team', icon: 'users', page: 'team' },
      profile,
    ],
  },
  {
    role: 'ROLE_DEVELOPER', slug: 'developer', label: 'Developer', tagline: 'See what you are building and with whom.',
    nav: [overview, { label: 'My Projects', path: 'projects', icon: 'folder', page: 'projects' }, details, profile],
  },
  {
    role: 'ROLE_TESTER', slug: 'tester', label: 'Tester', tagline: 'Know what to test and what it should do.',
    nav: [
      overview,
      { label: 'Assigned Projects', path: 'projects', icon: 'folder', page: 'projects' },
      { label: 'Project Requirements', path: 'requirements', icon: 'clipboard', page: 'requirements' },
      details,
      profile,
    ],
  },
  {
    role: 'ROLE_DEVOPS_ENGINEER', slug: 'devops', label: 'DevOps Engineer', tagline: 'Know what you will build, ship and run.',
    nav: [
      overview,
      { label: 'Assigned Projects', path: 'projects', icon: 'folder', page: 'projects' },
      details,
      { label: 'Technology Information', path: 'technology', icon: 'server', page: 'technology' },
      profile,
    ],
  },
];

export const roleConfig = (role: RoleName): RoleConfig => ROLES.find((r) => r.role === role)!;
