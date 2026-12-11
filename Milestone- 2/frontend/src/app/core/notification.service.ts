import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { buildParams } from './http-utils';
import { AppNotification, EventLogEntry, PageResponse } from './models';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private http = inject(HttpClient);

  list(unreadOnly: boolean, page: number, size = 15): Observable<PageResponse<AppNotification>> {
    return this.http.get<PageResponse<AppNotification>>('/api/notifications', { params: buildParams({ unreadOnly, page, size }) });
  }
  unreadCount(): Observable<{ unread: number }> {
    return this.http.get<{ unread: number }>('/api/notifications/unread-count');
  }
  markRead(id: number): Observable<AppNotification> {
    return this.http.patch<AppNotification>(`/api/notifications/${id}/read`, {});
  }
  markAllRead(): Observable<void> {
    return this.http.post<void>('/api/notifications/read-all', {});
  }
  /** Kafka event audit log (Admin and Project Manager). */
  events(projectId: number | null, page: number, size = 20): Observable<PageResponse<EventLogEntry>> {
    return this.http.get<PageResponse<EventLogEntry>>('/api/events', { params: buildParams({ projectId, page, size }) });
  }
}
