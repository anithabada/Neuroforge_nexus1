import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Burndown, Overview, SprintProgress, Velocity } from './models';

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private http = inject(HttpClient);

  overview(): Observable<Overview> {
    return this.http.get<Overview>('/api/analytics/overview');
  }
  progress(sprintId: number): Observable<SprintProgress> {
    return this.http.get<SprintProgress>(`/api/analytics/sprints/${sprintId}/progress`);
  }
  burndown(sprintId: number): Observable<Burndown> {
    return this.http.get<Burndown>(`/api/analytics/sprints/${sprintId}/burndown`);
  }
  velocity(projectId: number): Observable<Velocity> {
    return this.http.get<Velocity>('/api/analytics/velocity', { params: new HttpParams().set('projectId', projectId) });
  }
}
