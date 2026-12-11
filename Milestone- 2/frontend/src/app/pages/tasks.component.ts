import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { PRIORITIES, PageResponse, Priority, Project, Sprint, TASK_STATUSES, TASK_STATUS_LABELS, Task, TaskStatus, errorMessage } from '../core/models';
import { SprintService } from '../core/sprint.service';
import { TaskService } from '../core/task.service';
import { IconComponent } from '../shared/icon.component';
import { ConfirmComponent, PagerComponent, PriorityBadgeComponent, TaskStatusBadgeComponent, TaskTypeBadgeComponent } from '../shared/ui';

@Component({
  selector: 'app-tasks',
  standalone: true,
  imports: [RouterLink, DatePipe, IconComponent, ConfirmComponent, PagerComponent, PriorityBadgeComponent, TaskStatusBadgeComponent, TaskTypeBadgeComponent],
  template: `
    <div class="page-head">
      <div>
        <h1>{{ title }}</h1>
        <p>{{ canManage ? 'Create, assign and track the work of your sprints.' : 'Work assigned to you. Open a task to read details and comment.' }}</p>
      </div>
      @if (canManage) {
        <a class="btn" [routerLink]="base + '/tasks/new'"><app-icon name="plus" [size]="16" /> New task</a>
      } @else if (isTester) {
        <a class="btn" [routerLink]="base + '/tasks/new'" [queryParams]="{ type: 'BUG' }"><app-icon name="bug" [size]="16" /> Report bug</a>
      }
    </div>

    @if (notice()) { <div class="alert alert-success">{{ notice() }}</div> }
    @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }

    <div class="toolbar">
      @if (!canManage) {
        <div class="tabs" role="tablist" aria-label="Task scope">
          <button class="tab" [class.active]="scope === 'mine'" (click)="setScope('mine')">Assigned to me</button>
          <button class="tab" [class.active]="scope === 'all'" (click)="setScope('all')">All in my projects</button>
        </div>
      }
      <div class="search">
        <app-icon name="search" [size]="16" />
        <input type="search" placeholder="Search tasks by title" aria-label="Search tasks" (input)="onSearch($any($event.target).value)" />
      </div>
      @if (scope === 'all') {
        <select aria-label="Filter by project" (change)="onProject($any($event.target).value)">
          <option value="">All projects</option>
          @for (p of projects(); track p.id) { <option [value]="p.id">{{ p.projectName }}</option> }
        </select>
        @if (sprintOptions().length > 0) {
          <select aria-label="Filter by sprint" (change)="onSprint($any($event.target).value)">
            <option value="">All sprints</option>
            @for (s of sprintOptions(); track s.id) { <option [value]="s.id">{{ s.name }}</option> }
          </select>
        }
      }
      <select aria-label="Filter by status" (change)="onStatus($any($event.target).value)">
        <option value="">All statuses</option>
        @for (s of statuses; track s) { <option [value]="s">{{ statusLabel(s) }}</option> }
      </select>
      <select aria-label="Filter by priority" (change)="onPriority($any($event.target).value)">
        <option value="">All priorities</option>
        @for (p of priorities; track p) { <option [value]="p">{{ cap(p) }}</option> }
      </select>
    </div>

    <div class="card" style="padding:8px 12px">
      @if (loading()) {
        <div class="skeleton" style="height:180px;margin:8px"></div>
      } @else {
        @if (data(); as d) {
          @if (d.content.length === 0) {
            <div class="state"><h3>No tasks found</h3><p>{{ scope === 'mine' ? 'Nothing is assigned to you right now.' : 'Try different filters, or create a task.' }}</p></div>
          } @else {
            <div class="table-wrap">
              <table>
                <thead><tr><th>Task</th><th>Sprint</th><th>Assignee</th><th>Priority</th><th>Points</th><th>Due</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  @for (t of d.content; track t.id) {
                    <tr>
                      <td>
                        <a [routerLink]="base + '/tasks/' + t.id"><b>{{ t.title }}</b></a>
                        <div class="row" style="gap:6px;margin-top:4px"><app-task-type [value]="t.type" />
                          @if (t.commentCount > 0) { <span class="muted small row" style="gap:3px"><app-icon name="message" [size]="12" /> {{ t.commentCount }}</span> }
                        </div>
                      </td>
                      <td><div>{{ t.sprintName }}</div><div class="muted small">{{ t.projectName }}</div></td>
                      <td>{{ t.assignee ? t.assignee.fullName : 'Unassigned' }}</td>
                      <td><app-priority [value]="t.priority" /></td>
                      <td><span class="points">{{ t.storyPoints }}</span></td>
                      <td class="muted">{{ t.dueDate ? (t.dueDate | date: 'mediumDate') : '-' }}</td>
                      <td>
                        @if (t.canChangeStatus) {
                          <select class="mini-select" [attr.aria-label]="'Status of ' + t.title" (change)="setStatus(t, $any($event.target).value)">
                            @for (s of statuses; track s) { <option [value]="s" [selected]="t.status === s">{{ statusLabel(s) }}</option> }
                          </select>
                        } @else {
                          <app-task-status [value]="t.status" />
                        }
                      </td>
                      <td style="white-space:nowrap">
                        <a class="icon-btn" [routerLink]="base + '/tasks/' + t.id" aria-label="Open task"><app-icon name="eye" [size]="16" /></a>
                        @if (t.canEdit) {
                          <a class="icon-btn" [routerLink]="base + '/tasks/' + t.id + '/edit'" aria-label="Edit task"><app-icon name="edit" [size]="16" /></a>
                          <button class="icon-btn" (click)="toDelete.set(t)" aria-label="Delete task"><app-icon name="trash" [size]="16" /></button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <app-pager [page]="d.page" [totalPages]="d.totalPages" (pageChange)="goto($event)" />
            <p class="muted small" style="text-align:center;margin-top:8px">{{ d.totalElements }} task(s)</p>
          }
        }
      }
    </div>

    @if (toDelete(); as t) {
      <app-confirm title="Delete task?" [message]="'Delete ' + t.title + ' and its comments? This cannot be undone.'" [busy]="busy()"
                   (confirmed)="remove(t)" (cancelled)="toDelete.set(null)" />
    }
  `,
})
export class TasksComponent {
  private tasks = inject(TaskService);
  private sprints = inject(SprintService);
  private api = inject(ApiService);
  private auth = inject(AuthService);

  base = '/' + (this.auth.config()?.slug ?? '');
  canManage = this.auth.user()?.role === 'ROLE_ADMIN' || this.auth.user()?.role === 'ROLE_PROJECT_MANAGER';
  isTester = this.auth.user()?.role === 'ROLE_TESTER';
  title = this.canManage ? 'Tasks' : 'My Tasks';
  statuses = TASK_STATUSES;
  priorities = PRIORITIES;

  /** Managers see every task of their projects; others start with the tasks assigned to them. */
  scope: 'mine' | 'all' = this.canManage ? 'all' : 'mine';
  projectId: number | null = null;
  sprintId: number | null = null;
  status: TaskStatus | '' = '';
  priority: Priority | '' = '';
  q = '';
  page = 0;

  projects = signal<Project[]>([]);
  sprintOptions = signal<Sprint[]>([]);
  data = signal<PageResponse<Task> | null>(null);
  loading = signal(true);
  error = signal('');
  notice = signal('');
  toDelete = signal<Task | null>(null);
  busy = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.api.projects('', '', 0, 100).subscribe({ next: (r) => this.projects.set(r.content), error: () => this.projects.set([]) });
    this.load();
  }

  statusLabel(s: TaskStatus): string { return TASK_STATUS_LABELS[s]; }
  cap(p: Priority): string { return p.charAt(0) + p.slice(1).toLowerCase(); }

  load(): void {
    this.loading.set(true);
    const filter = { projectId: this.projectId, sprintId: this.sprintId, status: this.status, priority: this.priority, q: this.q, page: this.page, size: 10 };
    const request = this.scope === 'mine' ? this.tasks.mine(filter) : this.tasks.list(filter);
    request.subscribe({
      next: (d) => { this.data.set(d); this.loading.set(false); },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  setScope(s: 'mine' | 'all'): void { this.scope = s; this.page = 0; this.load(); }
  onSearch(v: string): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.q = v; this.page = 0; this.load(); }, 300);
  }
  onProject(v: string): void {
    this.projectId = v ? Number(v) : null;
    this.sprintId = null;
    this.sprintOptions.set([]);
    if (this.projectId !== null) {
      this.sprints.forProject(this.projectId).subscribe({ next: (s) => this.sprintOptions.set(s), error: () => this.sprintOptions.set([]) });
    }
    this.page = 0;
    this.load();
  }
  onSprint(v: string): void { this.sprintId = v ? Number(v) : null; this.page = 0; this.load(); }
  onStatus(v: string): void { this.status = v as TaskStatus | ''; this.page = 0; this.load(); }
  onPriority(v: string): void { this.priority = v as Priority | ''; this.page = 0; this.load(); }
  goto(p: number): void { this.page = p; this.load(); }

  setStatus(t: Task, value: string): void {
    this.error.set('');
    this.tasks.changeStatus(t.id, value as TaskStatus, 'FORM', t.version).subscribe({
      next: () => { this.flash('Status updated.'); this.load(); },
      error: (e) => { this.error.set(errorMessage(e)); this.load(); },
    });
  }

  remove(t: Task): void {
    this.busy.set(true);
    this.tasks.delete(t.id).subscribe({
      next: () => { this.busy.set(false); this.toDelete.set(null); this.flash('Task deleted.'); this.load(); },
      error: (e) => { this.busy.set(false); this.toDelete.set(null); this.error.set(errorMessage(e)); },
    });
  }

  private flash(msg: string): void {
    this.error.set('');
    this.notice.set(msg);
    setTimeout(() => this.notice.set(''), 3500);
  }
}
