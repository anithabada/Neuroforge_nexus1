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

// ===================== Milestone 2: sprints, tasks, issues, notifications, analytics =====================

export type SprintStatus = 'PLANNED' | 'ACTIVE' | 'COMPLETED';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskType = 'FEATURE' | 'BUG' | 'TESTING' | 'DEVOPS';

export interface Sprint {
  id: number;
  projectId: number;
  projectName: string;
  name: string;
  goal: string;
  status: SprintStatus;
  startDate: string;
  endDate: string;
  totalTasks: number;
  completedTasks: number;
  totalPoints: number;
  completedPoints: number;
  progressPercent: number;
  canManage: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SprintPayload {
  projectId?: number;
  name: string;
  goal: string;
  startDate: string;
  endDate: string;
}

export interface Task {
  id: number;
  projectId: number;
  projectName: string;
  sprintId: number;
  sprintName: string;
  sprintStatus: SprintStatus;
  title: string;
  description: string | null;
  type: TaskType;
  priority: Priority;
  status: TaskStatus;
  storyPoints: number;
  dueDate: string | null;
  assignee: User | null;
  createdBy: User;
  completedAt: string | null;
  version: number;
  canEdit: boolean;
  canChangeStatus: boolean;
  commentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskCreatePayload {
  sprintId: number;
  title: string;
  description: string | null;
  type: TaskType;
  priority: Priority;
  storyPoints: number;
  dueDate: string | null;
  assigneeId: number | null;
}

export interface TaskUpdatePayload {
  sprintId: number;
  title: string;
  description: string | null;
  type: TaskType;
  priority: Priority;
  storyPoints: number;
  dueDate: string | null;
}

export interface TaskComment {
  id: number;
  taskId: number;
  author: User;
  body: string;
  createdAt: string;
}

export interface Issue {
  id: number;
  projectId: number;
  projectName: string;
  reporter: User;
  title: string;
  description: string;
  createdAt: string;
}

export interface AppNotification {
  id: number;
  type: string;
  message: string;
  projectId: number | null;
  referenceId: number | null;
  seen: boolean;
  createdAt: string;
}

export interface EventLogEntry {
  id: number;
  eventId: string;
  eventType: string;
  taskId: number | null;
  sprintId: number | null;
  projectId: number | null;
  issueId: number | null;
  actorId: number | null;
  occurredAt: string;
  processedAt: string;
}

export interface Overview {
  totalSprints: number;
  plannedSprints: number;
  activeSprints: number;
  completedSprints: number;
  totalTasks: number;
  todoTasks: number;
  inProgressTasks: number;
  doneTasks: number;
  totalPoints: number;
  completedPoints: number;
  progressPercent: number;
  averageVelocity: number;
}

export interface SprintProgress {
  sprintId: number;
  sprintName: string;
  status: SprintStatus;
  totalTasks: number;
  todoTasks: number;
  inProgressTasks: number;
  doneTasks: number;
  pendingTasks: number;
  totalPoints: number;
  completedPoints: number;
  progressPercent: number;
  velocity: number;
}

export interface BurndownPoint { date: string; ideal: number; actual: number | null; }

export interface Burndown {
  sprintId: number;
  sprintName: string;
  startDate: string;
  endDate: string;
  totalPoints: number;
  points: BurndownPoint[];
  note: string;
}

export interface VelocityPoint { sprintId: number; sprintName: string; committedPoints: number; completedPoints: number; }
export interface Velocity { projectId: number; sprints: VelocityPoint[]; averageVelocity: number; }

export const SPRINT_STATUS_LABELS: Record<SprintStatus, string> = { PLANNED: 'Planned', ACTIVE: 'Active', COMPLETED: 'Completed' };
export const SPRINT_STATUSES: SprintStatus[] = ['PLANNED', 'ACTIVE', 'COMPLETED'];
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = { TODO: 'To Do', IN_PROGRESS: 'In Progress', DONE: 'Done' };
export const TASK_STATUSES: TaskStatus[] = ['TODO', 'IN_PROGRESS', 'DONE'];
export const TASK_TYPE_LABELS: Record<TaskType, string> = { FEATURE: 'Feature', BUG: 'Bug', TESTING: 'Testing', DEVOPS: 'DevOps' };
export const TASK_TYPES: TaskType[] = ['FEATURE', 'BUG', 'TESTING', 'DEVOPS'];
/** The one estimation scale, identical to the backend (StoryPoints.SCALE). */
export const STORY_POINT_SCALE: number[] = [0, 1, 2, 3, 5, 8, 13];
export const ISSUE_TITLE_MAX = 50;
export const ISSUE_DESCRIPTION_MAX = 2000;
