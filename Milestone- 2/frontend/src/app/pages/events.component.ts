import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ApiService } from '../core/api.service';
import { EventLogEntry, PageResponse, Project, errorMessage } from '../core/models';
import { NotificationService } from '../core/notification.service';
import { PagerComponent } from '../shared/ui';

/** Kafka events processed by the consumer (the audit log). Admin sees all projects, a Project Manager their own. */
@Component({
  selector: 'app-events',
  standalone: true,
  imports: [DatePipe, PagerComponent],
  template: `
    <div class="page-head"><div><h1>Kafka Events</h1><p>Every task, sprint and issue event delivered through Kafka and processed by the platform, newest first.</p></div></div>
    @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }
    <div class="toolbar">
      <select aria-label="Filter by project" (change)="onProject($any($event.target).value)">
        <option value="">All projects</option>
        @for (p of projects(); track p.id) { <option [value]="p.id">{{ p.projectName }}</option> }
      </select>
    </div>
    <div class="card" style="padding:8px 12px">
      @if (loading()) {
        <div class="skeleton" style="height:180px;margin:8px"></div>
      } @else {
        @if (data(); as d) {
          @if (d.content.length === 0) {
            <div class="state"><h3>No events yet</h3><p>Events appear here after tasks, sprints or issues change while Kafka is running (KAFKA_ENABLED=true).</p></div>
          } @else {
            <div class="table-wrap">
              <table>
                <thead><tr><th>Time</th><th>Event</th><th>Project</th><th>Task</th><th>Sprint</th><th>Issue</th><th>By (user id)</th><th>Event id</th></tr></thead>
                <tbody>
                  @for (e of d.content; track e.id) {
                    <tr>
                      <td class="muted">{{ e.occurredAt | date: 'medium' }}</td>
                      <td><span class="badge b-role">{{ e.eventType }}</span></td>
                      <td>{{ e.projectId ?? '-' }}</td><td>{{ e.taskId ?? '-' }}</td><td>{{ e.sprintId ?? '-' }}</td><td>{{ e.issueId ?? '-' }}</td>
                      <td>{{ e.actorId ?? '-' }}</td>
                      <td class="muted small" [title]="e.eventId">{{ e.eventId.slice(0, 8) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <app-pager [page]="d.page" [totalPages]="d.totalPages" (pageChange)="goto($event)" />
          }
        }
      }
    </div>
  `,
})
export class EventsComponent {
  private service = inject(NotificationService);
  private api = inject(ApiService);

  projects = signal<Project[]>([]);
  data = signal<PageResponse<EventLogEntry> | null>(null);
  loading = signal(true);
  error = signal('');
  projectId: number | null = null;
  page = 0;

  constructor() {
    this.api.projects('', '', 0, 100).subscribe({ next: (r) => this.projects.set(r.content), error: () => this.projects.set([]) });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.service.events(this.projectId, this.page).subscribe({
      next: (d) => { this.data.set(d); this.loading.set(false); },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  onProject(v: string): void { this.projectId = v ? Number(v) : null; this.page = 0; this.load(); }
  goto(p: number): void { this.page = p; this.load(); }
}
