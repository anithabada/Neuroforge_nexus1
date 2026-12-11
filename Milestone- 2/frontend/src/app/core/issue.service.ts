import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { buildParams } from './http-utils';
import { Issue, PageResponse } from './models';

@Injectable({ providedIn: 'root' })
export class IssueService {
  private http = inject(HttpClient);

  list(projectId: number | null, q: string, page: number, size = 10): Observable<PageResponse<Issue>> {
    return this.http.get<PageResponse<Issue>>('/api/issues', { params: buildParams({ projectId, q, page, size }) });
  }
  get(id: number): Observable<Issue> {
    return this.http.get<Issue>(`/api/issues/${id}`);
  }
  report(projectId: number, title: string, description: string): Observable<Issue> {
    return this.http.post<Issue>('/api/issues', { projectId, title, description });
  }
}
