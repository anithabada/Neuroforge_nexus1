import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { buildParams } from './http-utils';
import { PageResponse, Sprint, SprintPayload, SprintStatus, Task } from './models';

@Injectable({ providedIn: 'root' })
export class SprintService {
  private http = inject(HttpClient);

  list(projectId: number | null, status: SprintStatus | '', page: number, size = 9): Observable<PageResponse<Sprint>> {
    return this.http.get<PageResponse<Sprint>>('/api/sprints', { params: buildParams({ projectId, status, page, size }) });
  }
  forProject(projectId: number): Observable<Sprint[]> {
    return this.http.get<Sprint[]>(`/api/projects/${projectId}/sprints`);
  }
  get(id: number): Observable<Sprint> {
    return this.http.get<Sprint>(`/api/sprints/${id}`);
  }
  tasks(id: number): Observable<Task[]> {
    return this.http.get<Task[]>(`/api/sprints/${id}/tasks`);
  }
  create(body: SprintPayload): Observable<Sprint> {
    return this.http.post<Sprint>('/api/sprints', body);
  }
  update(id: number, body: SprintPayload): Observable<Sprint> {
    return this.http.put<Sprint>(`/api/sprints/${id}`, body);
  }
  start(id: number): Observable<Sprint> {
    return this.http.post<Sprint>(`/api/sprints/${id}/start`, {});
  }
  complete(id: number): Observable<Sprint> {
    return this.http.post<Sprint>(`/api/sprints/${id}/complete`, {});
  }
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`/api/sprints/${id}`);
  }
}
