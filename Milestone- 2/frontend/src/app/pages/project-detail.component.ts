import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Project, ROLE_LABELS, User, errorMessage } from '../core/models';
import { IconComponent } from '../shared/icon.component';
import { AvatarComponent, ConfirmComponent, PriorityBadgeComponent, StatusBadgeComponent } from '../shared/ui';

const STATUS_TEXT: Record<string, string> = {
  PLANNING: 'The project is being planned. Scope, team and schedule are still being shaped.',
  ACTIVE: 'The project is in progress and the team is working on it.',
  ON_HOLD: 'Work is paused. The Project Manager will resume it when ready.',
  COMPLETED: 'The project is complete.',
};

@Component({
  selector: 'app-project-detail',
  standalone: true,
  imports: [RouterLink, DatePipe, IconComponent, AvatarComponent, ConfirmComponent, PriorityBadgeComponent, StatusBadgeComponent],
  template: `
    <p style="margin-bottom:12px"><a [routerLink]="base + '/projects'"><app-icon name="left" [size]="14" /> Back to projects</a></p>

    @if (loading()) {
      <div class="state"><div class="spinner"></div>Loading project...</div>
    } @else if (loadError()) {
      <div class="card state"><h3>Cannot open this project</h3><p>{{ loadError() }}</p><a class="btn" [routerLink]="base + '/projects'">Back to projects</a></div>
    } @else {
  @if (project(); as p) {
      <div class="page-head">
        <div>
          <span class="code">{{ p.code }}</span>
          <h1>{{ p.projectName }}</h1>
          <div class="row" style="margin-top:8px"><app-status [value]="p.status" /><app-priority [value]="p.priority" /></div>
        </div>
        @if (canManage()) {
          <div class="row">
            <a class="btn btn-ghost" [routerLink]="base + '/projects/' + p.id + '/edit'"><app-icon name="edit" [size]="16" /> Edit</a>
            <button class="btn btn-danger" (click)="confirmDelete.set(true)"><app-icon name="trash" [size]="16" /> Delete</button>
          </div>
        }
      </div>

      @if (notice()) { <div class="alert alert-success">{{ notice() }}</div> }
      @if (error()) { <div class="alert alert-error">{{ error() }}</div> }

      <div class="grid cols-main">
        <div class="stack">
          <section class="card"><h2 style="margin-bottom:8px">Project overview</h2><p class="pre">{{ p.description }}</p></section>

          <section class="card">
            <h2 style="margin-bottom:12px">Project information</h2>
            <dl class="meta">
              <div><dt>Project ID</dt><dd>{{ p.code }}</dd></div>
              <div><dt>Project type</dt><dd>{{ p.projectType }}</dd></div>
              <div><dt>Start date</dt><dd>{{ p.startDate | date: 'mediumDate' }}</dd></div>
              <div><dt>Expected end date</dt><dd>{{ p.endDate | date: 'mediumDate' }}</dd></div>
              <div><dt>Created</dt><dd>{{ p.createdAt | date: 'mediumDate' }}</dd></div>
              <div><dt>Last updated</dt><dd>{{ p.updatedAt | date: 'medium' }}</dd></div>
            </dl>
          </section>

          <section class="card">
            <h2 style="margin-bottom:10px">Technology stack</h2>
            <div class="chips">@for (t of p.technologies; track t) { <span class="chip">{{ t }}</span> }</div>
          </section>

          <section class="card">
            <h2 style="margin-bottom:8px">Requirements</h2>
            @if (p.requirements) { <p class="pre">{{ p.requirements }}</p> }
            @else { <p class="muted">No requirements have been written for this project yet.</p> }
          </section>

          <section class="card">
            <h2>Project timeline</h2>
            <div class="timeline-bar" role="progressbar" [attr.aria-valuenow]="progress()" aria-valuemin="0" aria-valuemax="100"><span [style.width.%]="progress()"></span></div>
            <div class="timeline-labels"><span>{{ p.startDate | date: 'mediumDate' }}</span><span>{{ timelineNote() }}</span><span>{{ p.endDate | date: 'mediumDate' }}</span></div>
          </section>
        </div>

        <div class="stack">
          <section class="card">
            <h2 style="margin-bottom:12px">Current status</h2>
            <app-status [value]="p.status" />
            <p class="muted" style="margin-top:10px">{{ statusText() }}</p>
          </section>

          <section class="card">
            <h2 style="margin-bottom:12px">Project manager</h2>
            <div class="person"><app-avatar [name]="p.manager.fullName" />
              <div><div class="name">{{ p.manager.fullName }}</div><div class="muted small">{{ p.manager.email }}</div></div></div>
          </section>

          <section class="card">
            <div class="card-head" style="margin-bottom:8px"><h2>Team members</h2><span class="muted small">{{ p.memberCount }}</span></div>
            @if (p.members.length === 0) { <p class="muted">No one has been added to this project yet.</p> }
            @for (m of p.members; track m.id) {
              <div class="list-item">
                <app-avatar [name]="m.fullName" />
                <div><div class="name" style="font-weight:600">{{ m.fullName }}</div><div class="muted small">{{ roleLabel(m.role) }}</div></div>
                @if (canManage()) {
                  <button class="icon-btn right" (click)="remove(m)" [attr.aria-label]="'Remove ' + m.fullName"><app-icon name="x" [size]="16" /></button>
                }
              </div>
            }
            @if (canManage()) {
              <div class="row" style="margin-top:12px;flex-wrap:nowrap">
                <select aria-label="Choose a team member to add" (change)="pick.set(+$any($event.target).value || null)">
                  <option value="">Add a team member</option>
                  @for (u of candidates(); track u.id) { <option [value]="u.id">{{ u.fullName }} - {{ roleLabel(u.role) }}</option> }
                </select>
                <button class="btn btn-sm" [disabled]="!pick() || adding()" (click)="add()">Add</button>
              </div>
            }
          </section>
        </div>
      </div>
            @if (confirmDelete()) {
        <app-confirm title="Delete project?" [message]="'This permanently deletes ' + p.projectName + ' and removes its team. This cannot be undone.'"
                     [busy]="deleting()" (confirmed)="deleteProject(p)" (cancelled)="confirmDelete.set(false)" />
      }
    }
  }
  `,
})
export class ProjectDetailComponent {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  id = Number(this.route.snapshot.paramMap.get('id'));
  base = this.auth.config()?.slug
  ? '/' + this.auth.config()!.slug
  : '';

  project = signal<Project | null>(null);
  loading = signal(true);
  loadError = signal('');
  error = signal('');
  notice = signal('');
  assignable = signal<User[]>([]);
  pick = signal<number | null>(null);
  adding = signal(false);
  confirmDelete = signal(false);
  deleting = signal(false);

  canManage = computed(() => {
    const u = this.auth.user();
    const p = this.project();
    if (!u || !p) return false;
    return u.role === 'ROLE_ADMIN' || (u.role === 'ROLE_PROJECT_MANAGER' && p.manager.id === u.id);
  });

  candidates = computed(() => {
    const taken = new Set(this.project()?.members.map((m) => m.id) ?? []);
    return this.assignable().filter((u) => !taken.has(u.id));
  });

  progress = computed(() => {
    const p = this.project();
    if (!p) return 0;
    if (p.status === 'COMPLETED') return 100;
    const start = Date.parse(p.startDate);
    const end = Date.parse(p.endDate);
    if (!(end > start)) return 0;
    return Math.round(Math.min(1, Math.max(0, (Date.now() - start) / (end - start))) * 100);
  });

  timelineNote = computed(() => {
    const p = this.project();
    if (!p) return '';
    if (p.status === 'COMPLETED') return 'Completed';
    const now = Date.now();
    if (now < Date.parse(p.startDate)) return 'Not started yet';
    if (now > Date.parse(p.endDate)) return 'Past the expected end date';
    return `${this.progress()}% of the schedule elapsed`;
  });

  statusText = computed(() => STATUS_TEXT[this.project()?.status ?? 'PLANNING']);


  constructor() {
    this.reload(true);
  }

  roleLabel(r: keyof typeof ROLE_LABELS): string {
    return ROLE_LABELS[r];
  }

  private reload(first = false): void {
    this.error.set('');

    this.api.project(this.id).subscribe({
      next: (p) => {
        this.project.set(p);
        this.loading.set(false);

        if (first && this.canManage()) {
          this.api.assignableUsers().subscribe({
            next: (u) => this.assignable.set(u),
            error: () => this.assignable.set([]),
          });
        }
      },
      error: (e) => {
        this.loadError.set(errorMessage(e));
        this.loading.set(false);
      },
    });
  }

  add(): void {
    const uid = this.pick();
    if (!uid) return;

    this.adding.set(true);

    this.api.addMember(this.id, uid).subscribe({
      next: (u) => {
        this.adding.set(false);
        this.pick.set(null);
        this.flash(`${u.fullName} was added.`);
        this.reload();
      },
      error: (e) => {
        this.adding.set(false);
        this.error.set(errorMessage(e));
      },
    });
  }

  remove(m: User): void {
    this.api.removeMember(this.id, m.id).subscribe({
      next: () => {
        this.flash(`${m.fullName} was removed.`);
        this.reload();
      },
      error: (e) => this.error.set(errorMessage(e)),
    });
  }

  deleteProject(p: Project): void {
    this.deleting.set(true);

    this.api.deleteProject(p.id).subscribe({
      next: () => {
        this.router.navigateByUrl(`${this.base}/projects`);
      },
      error: (e) => {
        this.deleting.set(false);
        this.confirmDelete.set(false);
        this.error.set(errorMessage(e));
      },
    });
  }

  private flash(msg: string): void {
    this.error.set('');
    this.notice.set(msg);
    setTimeout(() => this.notice.set(''), 3500);
  }
}
