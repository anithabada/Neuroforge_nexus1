import { Component, computed, inject, signal } from '@angular/core';
import { ApiService } from '../core/api.service';
import { AnalyticsService } from '../core/analytics.service';
import { AuthService } from '../core/auth.service';
import { Burndown, Overview, Project, Sprint, SprintProgress, Velocity, errorMessage } from '../core/models';
import { SprintService } from '../core/sprint.service';
import { BarChartComponent, BarItem, ChartSegment, DonutChartComponent, LineChartComponent, LineSeries, ProgressRingComponent } from '../shared/charts';
import { IconComponent } from '../shared/icon.component';

interface StatCard { label: string; value: string; icon: string; }

/** Sprint dashboard: every number and chart point comes from the analytics API (real sprint and task rows). */
@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [IconComponent, ProgressRingComponent, DonutChartComponent, BarChartComponent, LineChartComponent],
  template: `
    <div class="page-head"><div><h1>{{ title }}</h1><p>Progress, velocity and burndown calculated from your real sprints and tasks.</p></div></div>
    @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }

    @if (overview(); as o) {
      <div class="stat-grid">
        @for (c of cards(); track c.label) {
          <div class="card stat">
            <span class="ico"><app-icon [name]="c.icon" [size]="20" /></span>
            <div><div class="num">{{ c.value }}</div><div class="lbl">{{ c.label }}</div></div>
          </div>
        }
      </div>
      <div class="grid cols-3" style="margin-top:16px">
        <section class="card"><h2 style="margin-bottom:8px">Overall task progress</h2>
          <div class="row" style="justify-content:center"><app-progress-ring [value]="o.progressPercent" label="tasks done" style="width:150px" /></div>
          <p class="muted small" style="text-align:center">{{ o.doneTasks }} of {{ o.totalTasks }} tasks &middot; {{ o.completedPoints }} / {{ o.totalPoints }} points</p>
        </section>
        <section class="card"><h2 style="margin-bottom:8px">Task distribution</h2>
          <app-donut-chart [segments]="overallSegments()" centerLabel="tasks" />
        </section>
        <section class="card"><h2 style="margin-bottom:8px">Sprints</h2>
          <app-donut-chart [segments]="sprintSegments()" centerLabel="sprints" />
        </section>
      </div>
    } @else if (loadingOverview()) {
      <div class="stat-grid">@for (i of [1, 2, 3, 4]; track i) { <div class="card skeleton" style="height:84px"></div> }</div>
    }

    <h2 style="margin:26px 0 12px">Sprint report</h2>
    <div class="toolbar">
      <select aria-label="Project" (change)="onProject($any($event.target).value)">
        <option value="" [selected]="projectId() === null">Select a project</option>
        @for (p of projects(); track p.id) { <option [value]="p.id" [selected]="projectId() === p.id">{{ p.projectName }}</option> }
      </select>
      <select aria-label="Sprint" (change)="onSprint($any($event.target).value)">
        <option value="" [selected]="sprintId() === null">Select a sprint</option>
        @for (s of sprints(); track s.id) { <option [value]="s.id" [selected]="sprintId() === s.id">{{ s.name }}</option> }
      </select>
    </div>

    @if (progress(); as p) {
      <div class="grid cols-main">
        <section class="card">
          <h2 style="margin-bottom:4px">Burndown</h2>
          @if (burndown(); as b) {
            <app-line-chart [labels]="burndownLabels()" [series]="burndownSeries()" />
            <p class="muted small" style="margin-top:8px">{{ b.note }}</p>
          }
        </section>
        <div class="stack">
          <section class="card">
            <h2 style="margin-bottom:8px">{{ p.sprintName }}</h2>
            <div class="row" style="justify-content:center"><app-progress-ring [value]="p.progressPercent" label="complete" style="width:140px" /></div>
            <dl class="meta" style="margin-top:12px">
              <div><dt>Total tasks</dt><dd>{{ p.totalTasks }}</dd></div>
              <div><dt>Pending</dt><dd>{{ p.pendingTasks }}</dd></div>
              <div><dt>To Do / In Progress / Done</dt><dd>{{ p.todoTasks }} / {{ p.inProgressTasks }} / {{ p.doneTasks }}</dd></div>
              <div><dt>Velocity (completed points)</dt><dd>{{ p.velocity }}</dd></div>
            </dl>
          </section>
        </div>
      </div>
    } @else if (sprintId() === null && projectId() !== null) {
      <div class="card state"><h3>No sprint selected</h3><p>This project has no sprint yet, or none is selected.</p></div>
    }

    @if (velocity(); as v) {
      <section class="card" style="margin-top:16px">
        <div class="card-head"><h2>Velocity by completed sprint</h2><span class="muted">Average: <b>{{ v.averageVelocity }}</b> points</span></div>
        @if (v.sprints.length === 0) { <p class="muted">No sprint has been completed in this project yet, so there is no velocity to show.</p> }
        <app-bar-chart [items]="velocityItems()" />
        <p class="muted small">Bright bar = completed points, faint bar = committed points.</p>
      </section>
    }
  `,
})
export class AnalyticsComponent {
  private analytics = inject(AnalyticsService);
  private sprintApi = inject(SprintService);
  private api = inject(ApiService);
  private auth = inject(AuthService);

  title = this.auth.config()?.nav.find((n) => n.page === 'analytics')?.label ?? 'Analytics';

  overview = signal<Overview | null>(null);
  loadingOverview = signal(true);
  projects = signal<Project[]>([]);
  sprints = signal<Sprint[]>([]);
  projectId = signal<number | null>(null);
  sprintId = signal<number | null>(null);
  progress = signal<SprintProgress | null>(null);
  burndown = signal<Burndown | null>(null);
  velocity = signal<Velocity | null>(null);
  error = signal('');

  cards = computed<StatCard[]>(() => {
    const o = this.overview();
    if (!o) return [];
    return [
      { label: 'Total sprints', value: String(o.totalSprints), icon: 'calendar-days' },
      { label: 'Active sprints', value: String(o.activeSprints), icon: 'activity' },
      { label: 'Completed sprints', value: String(o.completedSprints), icon: 'circle-check' },
      { label: 'Total tasks', value: String(o.totalTasks), icon: 'list-todo' },
      { label: 'To Do', value: String(o.todoTasks), icon: 'clock' },
      { label: 'In Progress', value: String(o.inProgressTasks), icon: 'workflow' },
      { label: 'Completed tasks', value: String(o.doneTasks), icon: 'check' },
      { label: 'Average velocity (pts)', value: String(o.averageVelocity), icon: 'chart-combined' },
    ];
  });
  overallSegments = computed<ChartSegment[]>(() => {
    const o = this.overview();
    return [
      { label: 'To Do', value: o?.todoTasks ?? 0, cls: 'seg-todo' },
      { label: 'In Progress', value: o?.inProgressTasks ?? 0, cls: 'seg-doing' },
      { label: 'Done', value: o?.doneTasks ?? 0, cls: 'seg-done' },
    ];
  });
  sprintSegments = computed<ChartSegment[]>(() => {
    const o = this.overview();
    return [
      { label: 'Planned', value: o?.plannedSprints ?? 0, cls: 'seg-todo' },
      { label: 'Active', value: o?.activeSprints ?? 0, cls: 'seg-doing' },
      { label: 'Completed', value: o?.completedSprints ?? 0, cls: 'seg-done' },
    ];
  });
  burndownLabels = computed(() => (this.burndown()?.points ?? []).map((p) => p.date.slice(5)));
  burndownSeries = computed<LineSeries[]>(() => {
    const pts = this.burndown()?.points ?? [];
    return [
      { name: 'Ideal', cls: 'line-ideal', values: pts.map((p) => p.ideal) },
      { name: 'Remaining', cls: 'line-actual', values: pts.map((p) => p.actual) },
    ];
  });
  velocityItems = computed<BarItem[]>(() => (this.velocity()?.sprints ?? []).map((s) => ({ label: s.sprintName, value: s.completedPoints, target: s.committedPoints })));

  constructor() {
    this.analytics.overview().subscribe({
      next: (o) => { this.overview.set(o); this.loadingOverview.set(false); },
      error: (e) => { this.error.set(errorMessage(e)); this.loadingOverview.set(false); },
    });
    this.api.projects('', '', 0, 100).subscribe({
      next: (r) => {
        this.projects.set(r.content);
        if (r.content.length > 0) this.selectProject(r.content[0].id);
      },
      error: (e) => this.error.set(errorMessage(e)),
    });
  }

  onProject(v: string): void {
    if (v) this.selectProject(Number(v));
  }

  onSprint(v: string): void {
    if (!v) return;
    this.sprintId.set(Number(v));
    this.loadSprintReport();
  }

  private selectProject(projectId: number): void {
    this.projectId.set(projectId);
    this.sprintId.set(null);
    this.progress.set(null);
    this.burndown.set(null);
    this.velocity.set(null);
    this.analytics.velocity(projectId).subscribe({ next: (v) => this.velocity.set(v), error: () => this.velocity.set(null) });
    this.sprintApi.forProject(projectId).subscribe({
      next: (list) => {
        this.sprints.set(list);
        const pick = list.find((s) => s.status === 'ACTIVE')?.id ?? list[0]?.id ?? null;
        this.sprintId.set(pick);
        if (pick !== null) this.loadSprintReport();
      },
      error: (e) => this.error.set(errorMessage(e)),
    });
  }

  private loadSprintReport(): void {
    const id = this.sprintId();
    if (id === null) return;
    this.analytics.progress(id).subscribe({ next: (p) => this.progress.set(p), error: (e) => this.error.set(errorMessage(e)) });
    this.analytics.burndown(id).subscribe({ next: (b) => this.burndown.set(b), error: () => this.burndown.set(null) });
  }
}
