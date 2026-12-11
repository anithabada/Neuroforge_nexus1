import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Dashboard, ROLE_LABELS, STATUS_LABELS, ProjectStatus, errorMessage } from '../core/models';
import { ChartSegment, DonutChartComponent } from '../shared/charts';
import { IconComponent } from '../shared/icon.component';
import { AvatarComponent, StatusBadgeComponent } from '../shared/ui';

interface StatCard { key: string; label: string; icon: string; }

const CARDS: Record<string, StatCard[]> = {
  ROLE_ADMIN: [
    { key: 'totalUsers', label: 'Total Users', icon: 'users' },
    { key: 'totalProjects', label: 'Total Projects', icon: 'folder' },
    { key: 'projectManagers', label: 'Project Managers', icon: 'briefcase' },
    { key: 'developers', label: 'Developers', icon: 'code' },
    { key: 'testers', label: 'Testers', icon: 'check' },
    { key: 'devopsEngineers', label: 'DevOps Engineers', icon: 'server' },
    { key: 'totalSprints', label: 'Total Sprints', icon: 'calendar-days' },
    { key: 'totalTasks', label: 'Total Tasks', icon: 'list-todo' },
  ],
  ROLE_PROJECT_MANAGER: [
    { key: 'totalProjects', label: 'Projects Created', icon: 'folder' },
    { key: 'activeProjects', label: 'Active Projects', icon: 'activity' },
    { key: 'completedProjects', label: 'Completed Projects', icon: 'check' },
    { key: 'teamMembers', label: 'Team Members', icon: 'users' },
    { key: 'totalTasks', label: 'Total Tasks', icon: 'list-todo' },
    { key: 'tasksInProgress', label: 'Tasks In Progress', icon: 'workflow' },
  ],
  ROLE_DEVELOPER: [
    { key: 'assignedProjects', label: 'Assigned Projects', icon: 'folder' },
    { key: 'activeProjects', label: 'Active Projects', icon: 'activity' },
    { key: 'completedProjects', label: 'Completed Projects', icon: 'check' },
    { key: 'technologiesInUse', label: 'Technologies', icon: 'layers' },    { key: 'myTasks', label: 'My Tasks', icon: 'list-todo' },
    { key: 'myTasksInProgress', label: 'My Tasks In Progress', icon: 'workflow' },
  ],
  ROLE_TESTER: [
    { key: 'assignedProjects', label: 'Assigned Projects', icon: 'folder' },
    { key: 'activeProjects', label: 'Active Projects', icon: 'activity' },
    { key: 'requirementsDocumented', label: 'Projects With Requirements', icon: 'clipboard' },    { key: 'myTasks', label: 'My Tasks', icon: 'list-todo' },
    { key: 'myTasksInProgress', label: 'My Tasks In Progress', icon: 'workflow' },
  ],
  ROLE_DEVOPS_ENGINEER: [
    { key: 'assignedProjects', label: 'Assigned Projects', icon: 'folder' },
    { key: 'activeProjects', label: 'Active Projects', icon: 'activity' },
    { key: 'completedProjects', label: 'Completed Projects', icon: 'check' },
    { key: 'technologiesInUse', label: 'Technologies in Use', icon: 'server' },    { key: 'myTasks', label: 'My Tasks', icon: 'list-todo' },
    { key: 'myTasksInProgress', label: 'My Tasks In Progress', icon: 'workflow' },
  ],
};

const INTRO: Record<string, string> = {
  ROLE_ADMIN: 'Platform-wide view of people and projects.',
  ROLE_PROJECT_MANAGER: 'Your projects and the people working on them.',
  ROLE_DEVELOPER: 'Projects and tasks assigned to you. Move your own tasks on the Kanban board.',
  ROLE_TESTER: 'Projects you test, the tasks assigned to you and the requirements to test against. Report bugs from the Tasks page.',
  ROLE_DEVOPS_ENGINEER: 'Projects you build, release and run, and the tasks assigned to you.',
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe, IconComponent, AvatarComponent, StatusBadgeComponent, DonutChartComponent],
  template: `
    @if (cfg; as c) {
      <div class="page-head">
        <div>
          <h1>{{ c.label }} Overview</h1>
          <p>{{ intro }}</p>
        </div>
      </div>

      @if (loading()) {
        <div class="state"><div class="spinner"></div>Loading your dashboard...</div>
      } @else if (error()) {
        <div class="state">
          <h3>Could not load the dashboard</h3><p>{{ error() }}</p>
          <button class="btn" (click)="load()">Try again</button>
        </div>
      } @else {
  @if (data(); as d) {
        <div class="stat-grid">
          @for (card of cards; track card.key) {
            <div class="card stat">
              <span class="ico"><app-icon [name]="card.icon" [size]="20" /></span>
              <div><div class="num">{{ d.stats[card.key] }}</div><div class="lbl">{{ card.label }}</div></div>
            </div>
          }
        </div>

        <div class="grid cols-main" style="margin-top:16px">
          <div class="stack">
            @if (isAdmin) {
              <div class="card">
                <div class="card-head"><h2>Recent users</h2><a [routerLink]="base + '/users'">View all</a></div>
                @for (u of d.recentUsers; track u.id) {
                  <div class="list-item">
                    <app-avatar [name]="u.fullName" />
                    <div><div class="person"><span class="name">{{ u.fullName }}</span></div><div class="muted small">{{ u.email }}</div></div>
                    <span class="badge b-role right">{{ roleLabel(u.role) }}</span>
                  </div>
                }
              </div>
            }
            <div class="card">
              <div class="card-head">
                <h2>{{ isMember ? 'Recent project updates' : 'Recent projects' }}</h2>
                <a [routerLink]="base + '/projects'">View all</a>
              </div>
              @if (d.recentProjects.length === 0) {
                <div class="state">
                  <h3>No projects yet</h3>
                  <p>{{ emptyHint }}</p>
                  @if (canCreate) { <a class="btn" [routerLink]="base + '/projects/new'"><app-icon name="plus" [size]="16" /> Create project</a> }
                </div>
              }
              @for (p of d.recentProjects; track p.id) {
                <div class="list-item">
                  <div>
                    <a [routerLink]="base + '/projects/' + p.id"><strong>{{ p.projectName }}</strong></a>
                    <div class="muted small">{{ p.code }} &middot; Updated {{ p.updatedAt | date: 'mediumDate' }} &middot; {{ p.memberCount }} members</div>
                  </div>
                  <span class="right"><app-status [value]="p.status" /></span>
                </div>
              }
            </div>
          </div>

          <div class="stack">
            <div class="card">
              <h2 style="margin-bottom:14px">Project status</h2>
              @for (s of statusBars(); track s.label) {
                <div class="bar-row"><span>{{ s.label }}</span><div class="bar"><span [style.width.%]="s.pct"></span></div><b>{{ s.value }}</b></div>
              }
            </div>
            @if (!isAdmin) {
              <div class="card">
                <h2 style="margin-bottom:10px">{{ isMember ? 'My task status' : 'Task status' }}</h2>
                <app-donut-chart [segments]="taskSegments()" centerLabel="tasks" />
              </div>
            }
            @if (isAdmin) {
              <div class="card">
                <h2 style="margin-bottom:14px">User distribution</h2>
                @for (s of distribution(); track s.label) {
                  <div class="bar-row"><span>{{ s.label }}</span><div class="bar"><span [style.width.%]="s.pct"></span></div><b>{{ s.value }}</b></div>
                }
              </div>
            }
            <div class="card">
              <h2 style="margin-bottom:12px">Quick actions</h2>
              <div class="stack" style="gap:8px">
                @for (q of quickLinks; track q.label) {
                  <a class="btn btn-ghost" [routerLink]="base + q.path" [queryParams]="q.query"><app-icon [name]="q.icon" [size]="16" /> {{ q.label }}</a>
                }
              </div>
            </div>
          </div>
        </div>
      }
    }
}
  `,
})
export class DashboardComponent {
  private api = inject(ApiService);
  private auth = inject(AuthService);

  cfg = this.auth.config();
  base = '/' + (this.cfg?.slug ?? '');
  cards = CARDS[this.cfg?.role ?? 'ROLE_DEVELOPER'];
  intro = INTRO[this.cfg?.role ?? 'ROLE_DEVELOPER'];
  isAdmin = this.cfg?.role === 'ROLE_ADMIN';
  canCreate = this.isAdmin || this.cfg?.role === 'ROLE_PROJECT_MANAGER';
  isMember = !this.canCreate;
  emptyHint = this.isMember
    ? 'You have not been added to a project yet. Ask your Project Manager to add you to a team.'
    : 'Create your first project to get started.';

  quickLinks: { label: string; path: string; icon: string; query?: Record<string, string | number> }[] = this.isAdmin
    ? [
        { label: 'Add a user', path: '/users', icon: 'plus', query: { create: 1 } },
        { label: 'Review roles', path: '/roles', icon: 'shield' },
        { label: 'Create a project', path: '/projects/new', icon: 'folder-kanban' },
        { label: 'Sprints', path: '/sprints', icon: 'calendar-days' },
        { label: 'Kafka Events', path: '/events', icon: 'workflow' },
      ]
    : this.canCreate
      ? [
          { label: 'Create a project', path: '/projects/new', icon: 'folder-kanban' },
          { label: 'New sprint', path: '/sprints/new', icon: 'calendar-days' },
          { label: 'New task', path: '/tasks/new', icon: 'plus' },
          { label: 'Kanban board', path: '/kanban', icon: 'kanban' },
          { label: 'Report an issue', path: '/issues/new', icon: 'alert-circle' },
        ]
      : [
          { label: 'Kanban board', path: '/kanban', icon: 'kanban' },
          { label: 'My tasks', path: '/tasks', icon: 'list-todo' },
          { label: 'Sprints', path: '/sprints', icon: 'calendar-days' },
          ...(this.cfg?.role === 'ROLE_TESTER' ? [{ label: 'Report a bug', path: '/tasks/new', icon: 'bug', query: { type: 'BUG' } }] : []),
          { label: 'Report an issue', path: '/issues/new', icon: 'alert-circle' },
        ];

  data = signal<Dashboard | null>(null);
  loading = signal(true);
  error = signal('');

  statusBars = computed(() => this.bars(this.data()?.statusSummary ?? {}, (k) => STATUS_LABELS[k as ProjectStatus] ?? k));
  /** Task counts straight from the dashboard API: "tasks..." for managers, "myTasks..." for team members. */
  taskSegments = computed<ChartSegment[]>(() => {
    const stats = this.data()?.stats ?? {};
    const prefix = this.isMember ? 'myTasks' : 'tasks';
    return [
      { label: 'To Do', value: stats[prefix + 'Todo'] ?? 0, cls: 'seg-todo' },
      { label: 'In Progress', value: stats[prefix + 'InProgress'] ?? 0, cls: 'seg-doing' },
      { label: 'Done', value: stats[prefix + 'Done'] ?? 0, cls: 'seg-done' },
    ];
  });
  distribution = computed(() => this.bars(this.data()?.userDistribution ?? {}, (k) => k));

  constructor() {
    this.load();
  }

  load(): void {
    if (!this.cfg) return;
    this.loading.set(true);
    this.error.set('');
    this.api.dashboard(this.cfg.slug).subscribe({
      next: (d) => { this.data.set(d); this.loading.set(false); },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  roleLabel(role: keyof typeof ROLE_LABELS): string {
    return ROLE_LABELS[role];
  }

  private bars(map: Record<string, number>, label: (k: string) => string) {
    const max = Math.max(1, ...Object.values(map));
    return Object.entries(map).map(([k, v]) => ({ label: label(k), value: v, pct: (v / max) * 100 }));
  }
}
