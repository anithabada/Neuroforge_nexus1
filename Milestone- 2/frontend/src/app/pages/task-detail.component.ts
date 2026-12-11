import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ROLE_LABELS, TASK_STATUSES, TASK_STATUS_LABELS, Task, TaskComment, TaskStatus, User, errorMessage } from '../core/models';
import { TaskService } from '../core/task.service';
import { IconComponent } from '../shared/icon.component';
import { AvatarComponent, ConfirmComponent, PriorityBadgeComponent, SprintStatusBadgeComponent, TaskStatusBadgeComponent, TaskTypeBadgeComponent } from '../shared/ui';

@Component({
  selector: 'app-task-detail',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, DatePipe, IconComponent, AvatarComponent, ConfirmComponent, PriorityBadgeComponent,
    SprintStatusBadgeComponent, TaskStatusBadgeComponent, TaskTypeBadgeComponent],
  template: `
    <p style="margin-bottom:12px"><a [routerLink]="base + '/tasks'"><app-icon name="left" [size]="14" /> Back to tasks</a></p>
    @if (loading()) {
      <div class="state"><div class="spinner"></div>Loading task...</div>
    } @else if (loadError()) {
      <div class="card state"><h3>Cannot open this task</h3><p>{{ loadError() }}</p><a class="btn" [routerLink]="base + '/tasks'">Back to tasks</a></div>
    } @else {
      @if (task(); as t) {
        <div class="page-head">
          <div>
            <span class="code">{{ t.projectName }} &middot; {{ t.sprintName }}</span>
            <h1>{{ t.title }}</h1>
            <div class="row" style="margin-top:8px"><app-task-status [value]="t.status" /><app-priority [value]="t.priority" /><app-task-type [value]="t.type" /><app-sprint-status [value]="t.sprintStatus" /></div>
          </div>
          @if (t.canEdit) {
            <div class="row">
              <a class="btn btn-ghost" [routerLink]="base + '/tasks/' + t.id + '/edit'"><app-icon name="edit" [size]="15" /> Edit</a>
              <button class="btn btn-danger" (click)="confirmDelete.set(true)"><app-icon name="trash" [size]="15" /> Delete</button>
            </div>
          }
        </div>

        @if (notice()) { <div class="alert alert-success">{{ notice() }}</div> }
        @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }

        <div class="grid cols-main">
          <div class="stack">
            <section class="card"><h2 style="margin-bottom:8px">Description</h2>
              @if (t.description) { <p class="pre">{{ t.description }}</p> } @else { <p class="muted">No description.</p> }
            </section>

            <section class="card">
              <h2 style="margin-bottom:12px">Comments ({{ comments().length }})</h2>
              @if (comments().length === 0) { <p class="muted">No comments yet.</p> }
              @for (c of comments(); track c.id) {
                <div class="list-item" style="align-items:flex-start">
                  <app-avatar [name]="c.author.fullName" />
                  <div>
                    <div><b>{{ c.author.fullName }}</b> <span class="muted small">{{ roleLabel(c.author.role) }} &middot; {{ c.createdAt | date: 'medium' }}</span></div>
                    <p class="pre" style="margin-top:2px">{{ c.body }}</p>
                  </div>
                </div>
              }
              <form [formGroup]="commentForm" (ngSubmit)="postComment()" novalidate style="margin-top:14px">
                <div class="field" style="margin-bottom:8px">
                  <label for="cm-body">Add a comment</label>
                  <textarea id="cm-body" formControlName="body" maxlength="1000" placeholder="Write a comment. It will not change the task status."></textarea>
                  <span class="hint">{{ commentForm.controls.body.value.length }} / 1000</span>
                </div>
                <button class="btn btn-sm" [disabled]="posting() || commentForm.controls.body.value.trim().length === 0"><app-icon name="send" [size]="14" /> {{ posting() ? 'Posting...' : 'Post comment' }}</button>
              </form>
            </section>
          </div>

          <div class="stack">
            <section class="card">
              <h2 style="margin-bottom:12px">Details</h2>
              <dl class="meta">
                <div><dt>Story points</dt><dd><span class="points">{{ t.storyPoints }}</span></dd></div>
                <div><dt>Due date</dt><dd>{{ t.dueDate ? (t.dueDate | date: 'mediumDate') : 'Not set' }}</dd></div>
                <div><dt>Created by</dt><dd>{{ t.createdBy.fullName }}</dd></div>
                <div><dt>Created</dt><dd>{{ t.createdAt | date: 'mediumDate' }}</dd></div>
                <div><dt>Updated</dt><dd>{{ t.updatedAt | date: 'medium' }}</dd></div>
                @if (t.completedAt) { <div><dt>Completed</dt><dd>{{ t.completedAt | date: 'medium' }}</dd></div> }
              </dl>
            </section>

            <section class="card">
              <h2 style="margin-bottom:10px">Status</h2>
              @if (t.canChangeStatus) {
                <select aria-label="Change task status" (change)="setStatus($any($event.target).value)">
                  @for (s of statuses; track s) { <option [value]="s" [selected]="t.status === s">{{ statusLabel(s) }}</option> }
                </select>
              } @else {
                <app-task-status [value]="t.status" />
                <p class="muted small" style="margin-top:8px">You can view this task but not change its status.</p>
              }
            </section>

            <section class="card">
              <h2 style="margin-bottom:10px">Assignee</h2>
              @if (t.canEdit) {
                <select aria-label="Assign task" (change)="setAssignee($any($event.target).value)">
                  <option value="" [selected]="!t.assignee">Unassigned</option>
                  @for (m of members(); track m.id) { <option [value]="m.id" [selected]="t.assignee?.id === m.id">{{ m.fullName }} - {{ roleLabel(m.role) }}</option> }
                </select>
              } @else if (t.assignee) {
                <div class="person"><app-avatar [name]="t.assignee.fullName" /><div><div class="name">{{ t.assignee.fullName }}</div><div class="muted small">{{ roleLabel(t.assignee.role) }}</div></div></div>
              } @else {
                <p class="muted">Unassigned</p>
              }
            </section>
          </div>
        </div>

        @if (confirmDelete()) {
          <app-confirm title="Delete task?" [message]="'Delete ' + t.title + ' and its comments? This cannot be undone.'" [busy]="busy()"
                       (confirmed)="remove()" (cancelled)="confirmDelete.set(false)" />
        }
      }
    }
  `,
})
export class TaskDetailComponent {
  private tasks = inject(TaskService);
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  id = Number(this.route.snapshot.paramMap.get('id'));
  base = '/' + (this.auth.config()?.slug ?? '');
  statuses = TASK_STATUSES;

  task = signal<Task | null>(null);
  comments = signal<TaskComment[]>([]);
  members = signal<User[]>([]);
  loading = signal(true);
  loadError = signal('');
  error = signal('');
  notice = signal('');
  posting = signal(false);
  busy = signal(false);
  confirmDelete = signal(false);

  commentForm = this.fb.nonNullable.group({ body: ['', [Validators.required, Validators.maxLength(1000)]] });

  constructor() {
    this.reload();
    this.loadComments();
  }

  roleLabel(r: keyof typeof ROLE_LABELS): string { return ROLE_LABELS[r]; }
  statusLabel(s: TaskStatus): string { return TASK_STATUS_LABELS[s]; }

  private reload(): void {
    this.tasks.get(this.id).subscribe({
      next: (t) => {
        this.task.set(t);
        this.loading.set(false);
        if (t.canEdit) {
          this.api.project(t.projectId).subscribe({ next: (p) => this.members.set(p.members), error: () => this.members.set([]) });
        }
      },
      error: (e) => { this.loadError.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  private loadComments(): void {
    this.tasks.comments(this.id).subscribe({ next: (c) => this.comments.set(c), error: () => this.comments.set([]) });
  }

  setStatus(value: string): void {
    const t = this.task();
    if (!t) return;
    this.error.set('');
    this.tasks.changeStatus(this.id, value as TaskStatus, 'FORM', t.version).subscribe({
      next: (u) => { this.task.set(u); this.flash('Status updated.'); },
      error: (e) => { this.error.set(errorMessage(e)); this.reload(); },
    });
  }

  setAssignee(value: string): void {
    this.error.set('');
    this.tasks.assign(this.id, value ? Number(value) : null).subscribe({
      next: (u) => { this.task.set(u); this.flash('Assignee updated.'); },
      error: (e) => { this.error.set(errorMessage(e)); this.reload(); },
    });
  }

  postComment(): void {
    const body = this.commentForm.controls.body.value.trim();
    if (!body) return;
    this.posting.set(true);
    this.tasks.addComment(this.id, body).subscribe({
      next: () => { this.posting.set(false); this.commentForm.reset({ body: '' }); this.loadComments(); this.reload(); },
      error: (e) => { this.posting.set(false); this.error.set(errorMessage(e)); },
    });
  }

  remove(): void {
    this.busy.set(true);
    this.tasks.delete(this.id).subscribe({
      next: () => this.router.navigate([this.base, 'tasks']),
      error: (e) => { this.busy.set(false); this.confirmDelete.set(false); this.error.set(errorMessage(e)); },
    });
  }

  private flash(msg: string): void {
    this.notice.set(msg);
    setTimeout(() => this.notice.set(''), 3500);
  }
}
