import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { AppNotification, PageResponse, errorMessage } from '../core/models';
import { NotificationService } from '../core/notification.service';
import { IconComponent } from '../shared/icon.component';
import { PagerComponent } from '../shared/ui';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [DatePipe, IconComponent, PagerComponent],
  template: `
    <div class="page-head">
      <div><h1>Notifications</h1><p>Updates about your projects, tasks, sprints and issues.</p></div>
      <button class="btn btn-ghost" (click)="markAll()" [disabled]="busy()"><app-icon name="check" [size]="16" /> Mark all as read</button>
    </div>
    @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }
    <div class="toolbar">
      <div class="tabs" role="tablist">
        <button class="tab" [class.active]="!unreadOnly" (click)="setUnread(false)">All</button>
        <button class="tab" [class.active]="unreadOnly" (click)="setUnread(true)">Unread</button>
      </div>
    </div>
    <div class="card" style="padding:6px 16px">
      @if (loading()) {
        <div class="skeleton" style="height:140px;margin:10px 0"></div>
      } @else {
        @if (data(); as d) {
          @if (d.content.length === 0) {
            <div class="state"><h3>You are all caught up</h3><p>{{ unreadOnly ? 'No unread notifications.' : 'No notifications yet.' }}</p></div>
          } @else {
            @for (n of d.content; track n.id) {
              <button class="notif" [class.unread]="!n.seen" (click)="open(n)">
                <span class="notif-ico"><app-icon [name]="iconOf(n.type)" [size]="18" /></span>
                <span class="notif-body"><span class="notif-msg">{{ n.message }}</span><span class="muted small">{{ n.createdAt | date: 'medium' }}</span></span>
                @if (!n.seen) { <span class="unread-dot" aria-label="Unread"></span> }
              </button>
            }
            <app-pager [page]="d.page" [totalPages]="d.totalPages" (pageChange)="goto($event)" />
          }
        }
      }
    </div>
  `,
})
export class NotificationsComponent {
  private service = inject(NotificationService);
  private auth = inject(AuthService);
  private router = inject(Router);

  base = '/' + (this.auth.config()?.slug ?? '');
  data = signal<PageResponse<AppNotification> | null>(null);
  loading = signal(true);
  busy = signal(false);
  error = signal('');
  unreadOnly = false;
  page = 0;

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.service.list(this.unreadOnly, this.page).subscribe({
      next: (d) => { this.data.set(d); this.loading.set(false); },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  setUnread(v: boolean): void { this.unreadOnly = v; this.page = 0; this.load(); }
  goto(p: number): void { this.page = p; this.load(); }

  iconOf(type: string): string {
    if (type === 'ISSUE_REPORTED') return 'alert-circle';
    if (type === 'SPRINT_COMPLETED') return 'calendar-days';
    if (type === 'TASK_COMPLETED') return 'circle-check';
    return 'list-todo';
  }

  /** Marks the notification read and opens what it is about. */
  open(n: AppNotification): void {
    const target = this.targetOf(n);
    const go = () => { if (target) this.router.navigateByUrl(target); else this.load(); };
    if (n.seen) { go(); return; }
    this.service.markRead(n.id).subscribe({ next: go, error: go });
  }

  markAll(): void {
    this.busy.set(true);
    this.service.markAllRead().subscribe({
      next: () => { this.busy.set(false); this.load(); },
      error: (e) => { this.busy.set(false); this.error.set(errorMessage(e)); },
    });
  }

  private targetOf(n: AppNotification): string | null {
    if (n.referenceId === null) return null;
    if (n.type === 'ISSUE_REPORTED') return `${this.base}/issues/${n.referenceId}`;
    if (n.type === 'SPRINT_COMPLETED') return `${this.base}/sprints/${n.referenceId}`;
    return `${this.base}/tasks/${n.referenceId}`;
  }
}
