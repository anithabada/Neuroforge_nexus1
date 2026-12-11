import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { Project, ROLE_LABELS, RoleName, User, errorMessage } from '../core/models';
import { AvatarComponent } from '../shared/ui';

@Component({
  selector: 'app-team',
  standalone: true,
  imports: [RouterLink, AvatarComponent],
  template: `
    <div class="page-head">
      <div><h1>Team Members</h1><p>Everyone working on your projects. Add or remove people from a project's page.</p></div>
    </div>
    @if (loading()) {
      <div class="state"><div class="spinner"></div>Loading team...</div>
    } @else if (error()) {
      <div class="alert alert-error">{{ error() }}</div>
    } @else if (people().length === 0) {
      <div class="card state">
        <h3>No team members yet</h3>
        <p>Open one of your projects and add developers, testers or DevOps engineers.</p>
        <a class="btn" routerLink="/manager/projects">Go to my projects</a>
      </div>
    } @else {
      <div class="card" style="padding:8px 12px">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Member</th><th>Role</th><th>Projects</th></tr></thead>
            <tbody>
              @for (p of people(); track p.user.id) {
                <tr>
                  <td><div class="person"><app-avatar [name]="p.user.fullName" />
                    <div><div class="name">{{ p.user.fullName }}</div><div class="muted small">{{ p.user.email }}</div></div></div></td>
                  <td><span class="badge b-role">{{ roleLabel(p.user.role) }}</span></td>
                  <td><div class="chips">@for (pr of p.projects; track pr.id) { <a class="chip" [routerLink]="'/manager/projects/' + pr.id">{{ pr.projectName }}</a> }</div></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }
  `,
})
export class TeamComponent {
  private projects = signal<Project[]>([]);
  loading = signal(true);
  error = signal('');

  people = computed(() => {
    const map = new Map<number, { user: User; projects: Project[] }>();
    for (const p of this.projects()) {
      for (const m of p.members) {
        const entry = map.get(m.id) ?? { user: m, projects: [] };
        entry.projects.push(p);
        map.set(m.id, entry);
      }
    }
    return [...map.values()].sort((a, b) => a.user.fullName.localeCompare(b.user.fullName));
  });

  constructor() {
    inject(ApiService).projects('', '', 0, 100).subscribe({
      next: (r) => { this.projects.set(r.content); this.loading.set(false); },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  roleLabel(r: RoleName): string {
    return ROLE_LABELS[r];
  }
}
