export type RoleName = 'ROLE_ADMIN' | 'ROLE_PROJECT_MANAGER' | 'ROLE_DEVELOPER' | 'ROLE_TESTER' | 'ROLE_DEVOPS_ENGINEER';
export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface User {
  id: number;
  fullName: string;
  email: string;
  role: RoleName;
  enabled: boolean;
  createdAt: string;
}

export interface AuthResponse { token: string; user: User; }

export interface Project {
  id: number;
  code: string;
  projectName: string;
  description: string;
  projectType: string;
  startDate: string;
  endDate: string;
  priority: Priority;
  status: ProjectStatus;
  technologyStack: string;
  technologies: string[];
  requirements: string | null;
  manager: User;
  members: User[];
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectPayload {
  projectName: string;
  description: string;
  projectType: string;
  startDate: string;
  endDate: string;
  technologyStack: string;
  priority: Priority;
  status: ProjectStatus;
  requirements: string | null;
  managerId: number | null;
  memberIds: number[];
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface Dashboard {
  stats: Record<string, number>;
  userDistribution: Record<string, number>;
  statusSummary: Record<string, number>;
  recentUsers: User[];
  recentProjects: Project[];
}

export const ROLE_LABELS: Record<RoleName, string> = {
  ROLE_ADMIN: 'Admin',
  ROLE_PROJECT_MANAGER: 'Project Manager',
  ROLE_DEVELOPER: 'Developer',
  ROLE_TESTER: 'Tester',
  ROLE_DEVOPS_ENGINEER: 'DevOps Engineer',
};

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  PLANNING: 'Planning',
  ACTIVE: 'Active',
  ON_HOLD: 'On Hold',
  COMPLETED: 'Completed',
};

export const STATUSES: ProjectStatus[] = ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED'];
export const PRIORITIES: Priority[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
export const PROJECT_TYPES = ['Web Application', 'Mobile Application', 'Enterprise Platform', 'API / Microservice', 'Data & Analytics', 'Other'];

export const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,64}$/;

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
}

/** Turns any HTTP error into a message a person can act on. */
export function errorMessage(err: unknown): string {
  const e = err as { status?: number; error?: { message?: string } };
  if (e?.status === 0) return 'Cannot reach the server. Check that the backend is running on port 8080.';
  return e?.error?.message || 'Something went wrong. Please try again.';
}
