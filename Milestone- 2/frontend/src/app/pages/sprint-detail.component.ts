import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnalyticsService } from '../core/analytics.service';
import { AuthService } from '../core/auth.service';
import { Sprint, SprintProgress, Task, errorMessage } from '../core/models';
import { SprintService } from '../core/sprint.service';
import { ChartSegment, DonutChartComponent, ProgressRingComponent } from '../shared/charts';
import { IconComponent } from '../shared/icon.component';
import { ConfirmComponent, PriorityBadgeComponent, SprintStatusBadgeComponent, TaskStatusBadgeComponent, TaskTypeBadgeComponent } from '../shared/ui';

@Component({
  selector: 'app-sprint-detail',
  standalone: true,
  imports: [RouterLink, DatePipe, IconComponent, ConfirmComponent, DonutChartComponent, ProgressRingComponent, PriorityBadgeComponent,
    SprintStatusBadgeComponent, TaskStatusBadgeComponent, TaskTypeBadgeComponent],
  template: `
    <p style="margin-bottom:12px"><a [routerLink]="base + '/sprints'"><app-icon name="left" [size]="14" /> Back to sprints</a></p>
    @if (loading()) {
      <div class="state"><div class="spinner"></div>Loading sprint...</div>
    } @else if (loadError()) {
      <div class="card state"><h3>Cannot open this sprint</h3><p>{{ loadError() }}</p><a class="btn" [routerLink]="base + '/sprints'">Back to sprints</a></div>
    } @else {
      @if (sprint(); as s) {
        <div class="page-head">
          <div>
            <span class="code">{{ s.projectName }}</span>
            <h1>{{ s.name }}</h1>
            <div class="row" style="margin-top:8px">
              <app-sprint-status [value]="s.status" />
              <span class="muted small row" style="gap:6px"><app-icon name="calendar-days" [size]="14" /> {{ s.startDate | date: 'mediumDate' }} - {{ s.endDate | date: 'mediumDate' }}</span>
            </div>
          </div>
          <div class="row">
            <a class="btn btn-ghost" [routerLink]="base + '/kanban'" [queryParams]="{ sprintId: s.id }"><app-icon name="kanban" [size]="16" /> Kanban board</a>
            @if (s.canManage) {
              @if (s.status === 'PLANNED') { <button class="btn" (click)="start()"><app-icon name="play" [size]="15" /> Start sprint</button> }
              @if (s.status === 'ACTIVE') { <button class="btn" (click)="confirmComplete.set(true)">Complete sprint</button> }
              @if (s.status !== 'COMPLETED') { <a class="btn btn-ghost" [routerLink]="base + '/sprints/' + s.id + '/edit'"><app-icon name="edit" [size]="15" /> Edit</a> }
            }
          </div>
        </div>

        @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }

        <div class="grid cols-main">
          <div class="stack">
            <section class="card"><h2 style="margin-bottom:8px">Sprint goal</h2><p class="pre">{{ s.goal }}</p></section>

            <section class="card">
              <div class="card-head">
                <h2>Tasks</h2>
                @if (canAddTask(s)) {
                  <a class="btn btn-sm" [routerLink]="base + '/tasks/new'" [queryParams]="taskParams(s)">
                    <app-icon [name]="isTester ? 'bug' : 'plus'" [size]="14" /> {{ isTester ? 'Report bug' : 'Add task' }}
                  </a>
                }
              </div>
              @if (tasks().length === 0) {
                <p class="muted">No tasks in this sprint yet.</p>
              } @else {
                <div class="table-wrap">
                  <table>
                    <thead><tr><th>Task</th><th>Assignee</th><th>Priority</th><th>Points</th><th>Status</th></tr></thead>
                    <tbody>
                      @for (t of tasks(); track t.id) {
                        <tr>
                          <td><a [routerLink]="base + '/tasks/' + t.id"><b>{{ t.title }}</b></a> <app-task-type [value]="t.type" /></td>
                          <td>{{ t.assignee ? t.assignee.fullName : 'Unassigned' }}</td>
                          <td><app-priority [value]="t.priority" /></td>
                          <td><span class="points">{{ t.storyPoints }}</span></td>
                          <td><app-task-status [value]="t.status" /></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </section>
          </div>

          <div class="stack">
            @if (progress(); as p) {
              <section class="card">
                <h2 style="margin-bottom:10px">Progress</h2>
                <div class="row" style="justify-content:center"><app-progress-ring [value]="p.progressPercent" label="of tasks done" style="width:150px" /></div>
                <dl class="meta" style="margin-top:12px">
                  <div><dt>Total tasks</dt><dd>{{ p.totalTasks }}</dd></div>
                  <div><dt>Pending</dt><dd>{{ p.pendingTasks }}</dd></div>
                  <div><dt>Story points</dt><dd>{{ p.completedPoints }} / {{ p.totalPoints }}</dd></div>
                  <div><dt>Velocity</dt><dd>{{ p.velocity }} pts</dd></div>
                </dl>
              </section>
              <section class="card">
                <h2 style="margin-bottom:10px">Task status</h2>
                <app-donut-chart [segments]="segments()" centerLabel="tasks" />
              </section>
            }
          </div>
        </div>

        @if (confirmComplete()) {
          <app-confirm title="Complete sprint?" [message]="'Complete ' + s.name + '? Unfinished tasks stay in this sprint and it can no longer be changed.'"
                       confirmLabel="Complete sprint" [busy]="busy()" (confirmed)="complete()" (cancelled)="confirmComplete.set(false)" />
        }
      }
    }
  `,
})
export class SprintDetailComponent {
  private sprints = inject(SprintService);
  private analytics = inject(AnalyticsService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);

  id = Number(this.route.snapshot.paramMap.get('id'));
  base = '/' + (this.auth.config()?.slug ?? '');
  isTester = this.auth.user()?.role === 'ROLE_TESTER';

  sprint = signal<Sprint | null>(null);
  progress = signal<SprintProgress | null>(null);
  tasks = signal<Task[]>([]);
  loading = signal(true);
  loadError = signal('');
  error = signal('');
  confirmComplete = signal(false);
  busy = signal(false);

  segments = computed<ChartSegment[]>(() => {
    const p = this.progress();
    return [
      { label: 'To Do', value: p?.todoTasks ?? 0, cls: 'seg-todo' },
      { label: 'In Progress', value: p?.inProgressTasks ?? 0, cls: 'seg-doing' },
      { label: 'Done', value: p?.doneTasks ?? 0, cls: 'seg-done' },
    ];
  });

  constructor() {
    this.reload();
  }

  /** Managers add tasks; a Tester may report a bug. Nobody adds to a completed sprint. */
  canAddTask(s: Sprint): boolean {
    return s.status !== 'COMPLETED' && (s.canManage || this.isTester);
  }

  taskParams(s: Sprint): Record<string, string | number> {
    return this.isTester ? { sprintId: s.id, projectId: s.projectId, type: 'BUG' } : { sprintId: s.id, projectId: s.projectId };
  }

  private reload(): void {
    this.sprints.get(this.id).subscribe({
      next: (s) => {
        this.sprint.set(s);
        this.loading.set(false);
        this.sprints.tasks(this.id).subscribe({ next: (t) => this.tasks.set(t), error: (e) => this.error.set(errorMessage(e)) });
        this.analytics.progress(this.id).subscribe({ next: (p) => this.progress.set(p), error: () => this.progress.set(null) });
      },
      error: (e) => { this.loadError.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  start(): void {
    this.error.set('');
    this.sprints.start(this.id).subscribe({ next: () => this.reload(), error: (e) => this.error.set(errorMessage(e)) });
  }

  complete(): void {
    this.busy.set(true);
    this.sprints.complete(this.id).subscribe({
      next: () => { this.busy.set(false); this.confirmComplete.set(false); this.reload(); },
      error: (e) => { this.busy.set(false); this.confirmComplete.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
