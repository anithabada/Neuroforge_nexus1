import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { IssueService } from '../core/issue.service';
import { Issue, PageResponse, Project, errorMessage } from '../core/models';
import { IconComponent } from '../shared/icon.component';
import { AvatarComponent, PagerComponent } from '../shared/ui';

@Component({
  selector: 'app-issues',
  standalone: true,
  imports: [RouterLink, DatePipe, IconComponent, AvatarComponent, PagerComponent],
  template: `
    <div class="page-head">
      <div><h1>Issues</h1><p>Problems reported by your project teams. Everyone in a project can report and read its issues.</p></div>
      <a class="btn" [routerLink]="base + '/issues/new'"><app-icon name="alert-circle" [size]="16" /> Report issue</a>
    </div>
    @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }

    <div class="toolbar">
      <div class="search">
        <app-icon name="search" [size]="16" />
        <input type="search" placeholder="Search issues" aria-label="Search issues" (input)="onSearch($any($event.target).value)" />
      </div>
      <select aria-label="Filter by project" (change)="onProject($any($event.target).value)">
        <option value="">All my projects</option>
        @for (p of projects(); track p.id) { <option [value]="p.id">{{ p.projectName }}</option> }
      </select>
    </div>

    @if (loading()) {
      <div class="stack">@for (i of [1, 2, 3]; track i) { <div class="card skeleton" style="height:92px"></div> }</div>
    } @else {
      @if (data(); as d) {
        @if (d.content.length === 0) {
          <div class="card state"><h3>No issues reported</h3><p>Nothing has been reported in your projects yet.</p>
            <a class="btn" [routerLink]="base + '/issues/new'">Report an issue</a></div>
        } @else {
          <div class="stack">
            @for (i of d.content; track i.id) {
              <article class="card issue-card">
                <div class="row" style="justify-content:space-between;align-items:flex-start">
                  <h3><a [routerLink]="base + '/issues/' + i.id">{{ i.title }}</a></h3>
                  <span class="chip">{{ i.projectName }}</span>
                </div>
                <p class="desc muted">{{ i.description }}</p>
                <div class="row small muted" style="gap:8px"><app-avatar [name]="i.reporter.fullName" [small]="true" /> {{ i.reporter.fullName }} &middot; {{ i.createdAt | date: 'medium' }}</div>
              </article>
            }
          </div>
          <app-pager [page]="d.page" [totalPages]="d.totalPages" (pageChange)="goto($event)" />
        }
      }
    }
  `,
})
export class IssuesComponent {
  private issues = inject(IssueService);
  private api = inject(ApiService);
  private auth = inject(AuthService);

  base = '/' + (this.auth.config()?.slug ?? '');
  projects = signal<Project[]>([]);
  data = signal<PageResponse<Issue> | null>(null);
  loading = signal(true);
  error = signal('');
  projectId: number | null = null;
  q = '';
  page = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.api.projects('', '', 0, 100).subscribe({ next: (r) => this.projects.set(r.content), error: () => this.projects.set([]) });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.issues.list(this.projectId, this.q, this.page).subscribe({
      next: (d) => { this.data.set(d); this.loading.set(false); },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  onSearch(v: string): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.q = v; this.page = 0; this.load(); }, 300);
  }
  onProject(v: string): void { this.projectId = v ? Number(v) : null; this.page = 0; this.load(); }
  goto(p: number): void { this.page = p; this.load(); }
}
