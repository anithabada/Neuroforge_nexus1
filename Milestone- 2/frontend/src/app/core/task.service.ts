import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { buildParams } from './http-utils';
import { PageResponse, Priority, Task, TaskComment, TaskCreatePayload, TaskStatus, TaskUpdatePayload } from './models';

export interface TaskFilter {
  projectId: number | null;
  sprintId: number | null;
  status: TaskStatus | '';
  priority: Priority | '';
  q: string;
  page: number;
  size: number;
}

@Injectable({ providedIn: 'root' })
export class TaskService {
  private http = inject(HttpClient);

  list(f: TaskFilter): Observable<PageResponse<Task>> {
    return this.http.get<PageResponse<Task>>('/api/tasks', {
      params: buildParams({ projectId: f.projectId, sprintId: f.sprintId, status: f.status, priority: f.priority, q: f.q, page: f.page, size: f.size }),
    });
  }
  /** Tasks assigned to the logged-in user. */
  mine(f: TaskFilter): Observable<PageResponse<Task>> {
    return this.http.get<PageResponse<Task>>('/api/tasks/my', {
      params: buildParams({ status: f.status, priority: f.priority, q: f.q, page: f.page, size: f.size }),
    });
  }
  get(id: number): Observable<Task> {
    return this.http.get<Task>(`/api/tasks/${id}`);
  }
  create(body: TaskCreatePayload): Observable<Task> {
    return this.http.post<Task>('/api/tasks', body);
  }
  update(id: number, body: TaskUpdatePayload): Observable<Task> {
    return this.http.put<Task>(`/api/tasks/${id}`, body);
  }
  assign(id: number, assigneeId: number | null): Observable<Task> {
    return this.http.patch<Task>(`/api/tasks/${id}/assignee`, { assigneeId });
  }
  /** source is BOARD when a card is moved on the Kanban board, FORM otherwise. */
  changeStatus(id: number, status: TaskStatus, source: 'BOARD' | 'FORM', expectedVersion: number | null): Observable<Task> {
    return this.http.patch<Task>(`/api/tasks/${id}/status`, { status, source, expectedVersion });
  }
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`/api/tasks/${id}`);
  }
  comments(id: number): Observable<TaskComment[]> {
    return this.http.get<TaskComment[]>(`/api/tasks/${id}/comments`);
  }
  addComment(id: number, body: string): Observable<TaskComment> {
    return this.http.post<TaskComment>(`/api/tasks/${id}/comments`, { body });
  }
}
