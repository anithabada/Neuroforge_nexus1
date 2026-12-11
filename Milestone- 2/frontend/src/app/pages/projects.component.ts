import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { PageResponse, Project, ProjectStatus, STATUSES, STATUS_LABELS, errorMessage } from '../core/models';
import { IconComponent } from '../shared/icon.component';
import { AvatarComponent, ConfirmComponent, PagerComponent, PriorityBadgeComponent, StatusBadgeComponent } from '../shared/ui';

type Mode = 'list' | 'details' | 'requirements' | 'technology';

@Component({
  selector: 'app-projects',
  standalone: true,
  imports: [RouterLink, DatePipe, IconComponent, AvatarComponent, ConfirmComponent, PagerComponent, PriorityBadgeComponent, StatusBadgeComponent],
  template: `
    <div class="page-head">
      <div><h1>{{ title }}</h1><p>{{ subtitle }}</p></div>
      @if (canManage) {
        <a class="btn" [routerLink]="base + '/projects/new'"><app-icon name="plus" [size]="16" /> New project</a>
      }
    </div>

    @if (notice()) { <div class="alert alert-success">{{ notice() }}</div> }

    <div class="toolbar">
      <div class="search">
        <app-icon name="search" [size]="16" />
        <input type="search" placeholder="Search projects" aria-label="Search projects" (input)="onSearch($any($event.target).value)" />
      </div>
      <select aria-label="Filter by status" (change)="onStatus($any($event.target).value)">
        <option value="">All statuses</option>
        @for (s of statuses; track s) { <option [value]="s">{{ label(s) }}</option> }
      </select>
    </div>

    @if (loading()) {
      <div class="state"><div class="spinner"></div>Loading projects...</div>
    } @else if (error()) {
      <div class="state"><h3>Could not load projects</h3><p>{{ error() }}</p><button class="btn" (click)="load()">Try again</button></div>
    } @else {
      @if (data(); as d) {
      @if (d.content.length === 0) {
        <div class="card state">
          <h3>{{ filtered ? 'No projects match your search' : 'No projects yet' }}</h3>
          <p>{{ filtered ? 'Clear the search or choose a different status.' : emptyHint }}</p>
          @if (canManage && !filtered) { <a class="btn" [routerLink]="base + '/projects/new'"><app-icon name="plus" [size]="16" /> Create project</a> }
        </div>
      } @else if (mode === 'list') {
        <div class="grid cols-3">
          @for (p of d.content; track p.id) {
            <article class="card project-card">
              <div class="row"><span class="code">{{ p.code }}</span><span class="right"><app-status [value]="p.status" /></span></div>
              <h3><a [routerLink]="base + '/projects/' + p.id">{{ p.projectName }}</a></h3>
              <p class="desc">{{ p.description }}</p>
              <dl class="meta">
                <div><dt>Project manager</dt><dd>{{ p.manager.fullName }}</dd></div>
                <div><dt>Priority</dt><dd><app-priority [value]="p.priority" /></dd></div>
                <div><dt>Start</dt><dd>{{ p.startDate | date: 'mediumDate' }}</dd></div>
                <div><dt>End</dt><dd>{{ p.endDate | date: 'mediumDate' }}</dd></div>
              </dl>
              <div class="chips">@for (t of p.technologies; track t) { <span class="chip">{{ t }}</span> }</div>
              <div class="card-foot">
                <span class="muted small row" style="gap:5px"><app-icon name="users" [size]="14" /> {{ p.memberCount }} {{ p.memberCount === 1 ? 'member' : 'members' }}</span>
                <span class="right row" style="gap:4px">
                  <a class="btn btn-ghost btn-sm" [routerLink]="base + '/projects/' + p.id">View</a>
                  @if (canManage) {
                    <a class="icon-btn" [routerLink]="base + '/projects/' + p.id + '/edit'" aria-label="Edit project"><app-icon name="edit" [size]="16" /></a>
                    <button class="icon-btn" (click)="toDelete.set(p)" aria-label="Delete project"><app-icon name="trash" [size]="16" /></button>
                  }
                </span>
              </div>
            </article>
          }
        </div>
      } @else {
        <div class="stack">
          @for (p of d.content; track p.id) {
            <section class="card">
              <div class="card-head">
                <div><a [routerLink]="base + '/projects/' + p.id"><h2>{{ p.projectName }}</h2></a><span class="code">{{ p.code }}</span></div>
                <app-status [value]="p.status" />
              </div>
              @switch (mode) {
                @case ('requirements') {
                  <p class="label">What it should do</p>
                  <p class="muted" style="margin:4px 0 12px">{{ p.description }}</p>
                  <p class="label">Requirements</p>
                  @if (p.requirements) { <p class="pre" style="margin-top:4px">{{ p.requirements }}</p> }
                  @else { <p class="muted" style="margin-top:4px">No requirements have been written for this project yet. Ask the Project Manager to add them.</p> }
                }
                @case ('technology') {
                  <div class="chips" style="margin-bottom:12px">@for (t of p.technologies; track t) { <span class="chip">{{ t }}</span> }</div>
                  <dl class="meta">
                    <div><dt>Project type</dt><dd>{{ p.projectType }}</dd></div>
                    <div><dt>Project manager</dt><dd>{{ p.manager.fullName }} <span class="muted small">({{ p.manager.email }})</span></dd></div>
                  </dl>
                }
                @default {
                  <dl class="meta" style="grid-template-columns: repeat(4, 1fr)">
                    <div><dt>Project manager</dt><dd>{{ p.manager.fullName }}</dd></div>
                    <div><dt>Type</dt><dd>{{ p.projectType }}</dd></div>
                    <div><dt>Priority</dt><dd><app-priority [value]="p.priority" /></dd></div>
                    <div><dt>Timeline</dt><dd>{{ p.startDate | date: 'mediumDate' }} - {{ p.endDate | date: 'mediumDate' }}</dd></div>
                  </dl>
                  <p class="muted" style="margin:12px 0 10px">{{ p.description }}</p>
                  <div class="row">
                    <span class="label">Team</span>
                    @for (m of p.members; track m.id) { <span class="row" style="gap:6px"><app-avatar [name]="m.fullName" [small]="true" /> {{ m.fullName }}</span> }
                    @if (p.members.length === 0) { <span class="muted">No team members yet</span> }
                  </div>
                }
              }
              <div style="margin-top:14px"><a class="btn btn-ghost btn-sm" [routerLink]="base + '/projects/' + p.id">Open project</a></div>
            </section>
          }
        </div>
      }
      <app-pager [page]="d.page" [totalPages]="d.totalPages" (pageChange)="goto($event)" />
    }
}

    @if (toDelete(); as p) {
      <app-confirm title="Delete project?" [message]="'This permanently deletes ' + p.projectName + ' and removes its team. This cannot be undone.'"
                   [busy]="deleting()" (confirmed)="remove(p)" (cancelled)="toDelete.set(null)" />
    }
  `,
})
export class ProjectsComponent {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);

  mode = (this.route.snapshot.data['mode'] ?? 'list') as Mode;
  cfg = this.auth.config();
  base = '/' + (this.cfg?.slug ?? '');
  canManage = this.cfg?.role === 'ROLE_ADMIN' || this.cfg?.role === 'ROLE_PROJECT_MANAGER';
  statuses = STATUSES;
  size = this.mode === 'list' ? 9 : 6;

  title = this.cfg?.nav.find((n) => n.page === (this.mode === 'list' ? 'projects' : this.mode))?.label ?? 'Projects';
  subtitle = {
    list: this.canManage ? 'Create, edit and track your projects.' : 'Projects you have been added to.',
    details: 'Manager, timeline, priority and team for each assigned project.',
    requirements: 'What each project must do, so you know what to test.',
    technology: 'The technology stack and contacts for each assigned project.',
  }[this.mode];
  emptyHint = this.canManage ? 'Create a project to get started.' : 'You have not been added to a project yet. Ask your Project Manager to add you.';

  q = '';
  status: ProjectStatus | '' = '';
  page = 0;
  filtered = false;
  data = signal<PageResponse<Project> | null>(null);
  loading = signal(true);
  error = signal('');
  notice = signal('');
  toDelete = signal<Project | null>(null);
  deleting = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.load();
  }

  label(s: ProjectStatus): string {
    return STATUS_LABELS[s];
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.filtered = !!this.q || !!this.status;
    this.api.projects(this.q, this.status, this.page, this.size).subscribe({
      next: (d) => { this.data.set(d); this.loading.set(false); },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  onSearch(v: string): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.q = v; this.page = 0; this.load(); }, 300);
  }
  onStatus(v: string): void { this.status = v as ProjectStatus | ''; this.page = 0; this.load(); }
  goto(p: number): void { this.page = p; this.load(); }

  remove(p: Project): void {
    this.deleting.set(true);
    this.api.deleteProject(p.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.toDelete.set(null);
        this.notice.set(`${p.projectName} was deleted.`);
        setTimeout(() => this.notice.set(''), 4000);
        this.load();
      },
      error: (e) => { this.deleting.set(false); this.toDelete.set(null); this.error.set(errorMessage(e)); },
    });
  }
}
