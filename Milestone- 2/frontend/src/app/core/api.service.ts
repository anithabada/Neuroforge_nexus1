import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Dashboard, PageResponse, Project, ProjectPayload, ProjectStatus, RoleName, User } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  // dashboards
  dashboard(slug: string): Observable<Dashboard> {
    return this.http.get<Dashboard>(`/api/dashboard/${slug}`);
  }

  // users (Admin)
  users(q: string, role: string, page: number, size = 10): Observable<PageResponse<User>> {
    const params = new HttpParams().set('q', q).set('role', role).set('page', page).set('size', size);
    return this.http.get<PageResponse<User>>('/api/users', { params });
  }
  assignableUsers(): Observable<User[]> {
    return this.http.get<User[]>('/api/users/assignable');
  }
  createUser(body: { fullName: string; email: string; password: string; role: RoleName }): Observable<User> {
    return this.http.post<User>('/api/users', body);
  }
  updateUser(id: number, body: { fullName: string; email: string; password?: string }): Observable<User> {
    return this.http.put<User>(`/api/users/${id}`, body);
  }
  setUserStatus(id: number, enabled: boolean): Observable<User> {
    return this.http.patch<User>(`/api/users/${id}/status`, { enabled });
  }
  setUserRole(id: number, role: RoleName): Observable<User> {
    return this.http.patch<User>(`/api/users/${id}/role`, { role });
  }

  // projects
  projects(q: string, status: ProjectStatus | '', page: number, size = 9): Observable<PageResponse<Project>> {
    let params = new HttpParams().set('q', q).set('page', page).set('size', size);
    if (status) params = params.set('status', status);
    return this.http.get<PageResponse<Project>>('/api/projects', { params });
  }
  project(id: number): Observable<Project> {
    return this.http.get<Project>(`/api/projects/${id}`);
  }
  createProject(body: ProjectPayload): Observable<Project> {
    return this.http.post<Project>('/api/projects', body);
  }
  updateProject(id: number, body: ProjectPayload): Observable<Project> {
    return this.http.put<Project>(`/api/projects/${id}`, body);
  }
  deleteProject(id: number): Observable<void> {
    return this.http.delete<void>(`/api/projects/${id}`);
  }
  addMember(projectId: number, userId: number): Observable<User> {
    return this.http.post<User>(`/api/projects/${projectId}/members`, { userId });
  }
  removeMember(projectId: number, userId: number): Observable<void> {
    return this.http.delete<void>(`/api/projects/${projectId}/members/${userId}`);
  }

  // profile
  profile(): Observable<User> {
    return this.http.get<User>('/api/profile');
  }
  updateProfile(body: { fullName: string; currentPassword?: string; newPassword?: string }): Observable<User> {
    return this.http.put<User>('/api/profile', body);
  }
}
