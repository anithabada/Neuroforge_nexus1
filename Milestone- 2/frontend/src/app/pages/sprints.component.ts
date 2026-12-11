import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { PageResponse, Project, SPRINT_STATUSES, SPRINT_STATUS_LABELS, Sprint, SprintStatus, errorMessage } from '../core/models';
import { SprintService } from '../core/sprint.service';
import { IconComponent } from '../shared/icon.component';
import { ConfirmComponent, PagerComponent, SprintStatusBadgeComponent } from '../shared/ui';
import { Observable } from 'rxjs';

interface PendingAction { kind: 'delete' | 'complete'; sprint: Sprint; }

@Component({
  selector: 'app-sprints',
  standalone: true,
  imports: [RouterLink, DatePipe, IconComponent, ConfirmComponent, PagerComponent, SprintStatusBadgeComponent],
  template: `
    <div class="page-head">
      <div><h1>Sprints</h1><p>{{ canManage ? 'Plan, start and complete sprints for your projects.' : 'Sprints of the projects you belong to.' }}</p></div>
      @if (canManage) {
        <a class="btn" [routerLink]="base + '/sprints/new'"><app-icon name="plus" [size]="16" /> New sprint</a>
      }
    </div>

    @if (notice()) { <div class="alert alert-success">{{ notice() }}</div> }
    @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }

    <div class="toolbar">
      <select aria-label="Filter by project" (change)="onProject($any($event.target).value)">
        <option value="">All projects</option>
        @for (p of projects(); track p.id) { <option [value]="p.id">{{ p.projectName }}</option> }
      </select>
      <div class="tabs" role="tablist" aria-label="Sprint status">
        <button class="tab" [class.active]="status === ''" (click)="onStatus('')">All</button>
        @for (s of statuses; track s) {
          <button class="tab" [class.active]="status === s" (click)="onStatus(s)">{{ label(s) }}</button>
        }
      </div>
    </div>

    @if (loading()) {
      <div class="grid cols-3">@for (i of [1, 2, 3]; track i) { <div class="card skeleton" style="height:190px"></div> }</div>
    } @else {
      @if (data(); as d) {
        @if (d.content.length === 0) {
          <div class="card state">
            <h3>No sprints found</h3>
            <p>{{ canManage ? 'Create a sprint to start planning work.' : 'Your Project Manager has not created a sprint for your projects yet.' }}</p>
            @if (canManage) { <a class="btn" [routerLink]="base + '/sprints/new'"><app-icon name="plus" [size]="16" /> Create sprint</a> }
          </div>
        } @else {
          <div class="grid cols-3">
            @for (s of d.content; track s.id) {
              <article class="card project-card">
                <div class="row"><span class="code">{{ s.projectName }}</span><span class="right"><app-sprint-status [value]="s.status" /></span></div>
                <h3><a [routerLink]="base + '/sprints/' + s.id">{{ s.name }}</a></h3>
                <p class="desc">{{ s.goal }}</p>
                <p class="muted small row" style="gap:6px"><app-icon name="calendar-days" [size]="14" /> {{ s.startDate | date: 'mediumDate' }} - {{ s.endDate | date: 'mediumDate' }}</p>
                <div>
                  <div class="row small muted" style="justify-content:space-between"><span>{{ s.completedTasks }} of {{ s.totalTasks }} tasks</span><b>{{ s.progressPercent }}%</b></div>
                  <div class="bar" style="margin-top:6px"><span [style.width.%]="s.progressPercent"></span></div>
                  <p class="muted small" style="margin-top:6px">{{ s.completedPoints }} / {{ s.totalPoints }} story points</p>
                </div>
                <div class="card-foot">
                  <a class="btn btn-ghost btn-sm" [routerLink]="base + '/sprints/' + s.id">Open</a>
                  <a class="btn btn-ghost btn-sm" [routerLink]="base + '/kanban'" [queryParams]="{ sprintId: s.id }">Board</a>
                  @if (s.canManage) {
                    <span class="right row" style="gap:4px">
                      @if (s.status === 'PLANNED') { <button class="btn btn-sm" (click)="start(s)"><app-icon name="play" [size]="13" /> Start</button> }
                      @if (s.status === 'ACTIVE') { <button class="btn btn-sm" (click)="pending.set({ kind: 'complete', sprint: s })">Complete</button> }
                      @if (s.status !== 'COMPLETED') { <a class="icon-btn" [routerLink]="base + '/sprints/' + s.id + '/edit'" aria-label="Edit sprint"><app-icon name="edit" [size]="16" /></a> }
                      @if (s.status === 'PLANNED') { <button class="icon-btn" (click)="pending.set({ kind: 'delete', sprint: s })" aria-label="Delete sprint"><app-icon name="trash" [size]="16" /></button> }
                    </span>
                  }
                </div>
              </article>
            }
          </div>
          <app-pager [page]="d.page" [totalPages]="d.totalPages" (pageChange)="goto($event)" />
        }
      }
    }

    @if (pending(); as a) {
      <app-confirm [title]="a.kind === 'delete' ? 'Delete sprint?' : 'Complete sprint?'"
                   [message]="a.kind === 'delete' ? 'Delete ' + a.sprint.name + '? This cannot be undone.' : 'Complete ' + a.sprint.name + '? Unfinished tasks stay in this sprint and the sprint can no longer be changed.'"
                   [confirmLabel]="a.kind === 'delete' ? 'Delete' : 'Complete sprint'" [busy]="busy()"
                   (confirmed)="run(a)" (cancelled)="pending.set(null)" />
    }
  `,
})
export class SprintsComponent {
  private sprints = inject(SprintService);
  private api = inject(ApiService);
  private auth = inject(AuthService);

  base = '/' + (this.auth.config()?.slug ?? '');
  canManage = this.auth.user()?.role === 'ROLE_ADMIN' || this.auth.user()?.role === 'ROLE_PROJECT_MANAGER';
  statuses = SPRINT_STATUSES;

  projects = signal<Project[]>([]);
  data = signal<PageResponse<Sprint> | null>(null);
  loading = signal(true);
  error = signal('');
  notice = signal('');
  pending = signal<PendingAction | null>(null);
  busy = signal(false);
  projectId: number | null = null;
  status: SprintStatus | '' = '';
  page = 0;

  constructor() {
    this.api.projects('', '', 0, 100).subscribe({ next: (r) => this.projects.set(r.content), error: () => this.projects.set([]) });
    this.load();
  }

  label(s: SprintStatus): string { return SPRINT_STATUS_LABELS[s]; }

  load(): void {
    this.loading.set(true);
    this.sprints.list(this.projectId, this.status, this.page).subscribe({
      next: (d) => { this.data.set(d); this.loading.set(false); },
      error: (e: unknown) => {this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  onProject(v: string): void { this.projectId = v ? Number(v) : null; this.page = 0; this.load(); }
  onStatus(s: SprintStatus | ''): void { this.status = s; this.page = 0; this.load(); }
  goto(p: number): void { this.page = p; this.load(); }

  start(s: Sprint): void {
    this.error.set('');
    this.sprints.start(s.id).subscribe({
      next: () => { this.flash(`${s.name} is now active.`); this.load(); },
      error: (e) => this.error.set(errorMessage(e)),
    });
  }

  run(a: PendingAction): void {
  this.busy.set(true);

  const call: Observable<unknown> =
    a.kind === 'delete'
      ? this.sprints.delete(a.sprint.id)
      : this.sprints.complete(a.sprint.id);

  call.subscribe({
    next: () => {
      this.busy.set(false);
      this.pending.set(null);
      this.flash(
        a.kind === 'delete'
          ? `${a.sprint.name} was deleted.`
          : `${a.sprint.name} was completed.`
      );
      this.load();
    },
    error: (e: unknown) => {
      this.busy.set(false);
      this.pending.set(null);
      this.error.set(errorMessage(e));
    },
  });
}

  private flash(msg: string): void {
    this.error.set('');
    this.notice.set(msg);
    setTimeout(() => this.notice.set(''), 4000);
  }
}
