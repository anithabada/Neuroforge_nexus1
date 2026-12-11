import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';

type Cell = 'yes' | 'view' | 'no' | 'own';
const ROWS: { label: string; cells: Cell[] }[] = [
  // Admin, Project Manager, Developer, Tester, DevOps
  { label: 'Manage users and roles', cells: ['yes', 'no', 'no', 'no', 'no'] },
  { label: 'View platform statistics', cells: ['yes', 'no', 'no', 'no', 'no'] },
  { label: 'Create projects', cells: ['yes', 'yes', 'no', 'no', 'no'] },
  { label: 'Edit projects', cells: ['yes', 'own', 'no', 'no', 'no'] },
  { label: 'Delete projects', cells: ['yes', 'own', 'no', 'no', 'no'] },
  { label: 'Add / remove team members', cells: ['yes', 'own', 'no', 'no', 'no'] },
  { label: 'View projects', cells: ['yes', 'own', 'view', 'view', 'view'] },
  { label: 'View team members and technology', cells: ['yes', 'own', 'view', 'view', 'view'] },
  { label: 'Update own profile', cells: ['yes', 'yes', 'yes', 'yes', 'yes'] },
];

@Component({
  selector: 'app-roles',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="page-head">
      <div><h1>Role &amp; Permissions</h1><p>The five roles are fixed. Permissions are enforced by the server on every request.</p></div>
      <a class="btn" [routerLink]="'/admin/users'">Assign roles</a>
    </div>
    <div class="card" style="padding:8px 12px">
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Permission</th>
              @for (h of heads; track h) { <th>{{ h }}</th> }
            </tr>
            <tr><th class="muted">Users with role</th>
              @for (h of heads; track h) { <th>{{ counts()[h] }}</th> }
            </tr>
          </thead>
          <tbody>
            @for (r of rows; track r.label) {
              <tr>
                <td>{{ r.label }}</td>
                @for (c of r.cells; track $index) {
                  <td>
                    @switch (c) {
                      @case ('yes') { <span class="perm-yes" title="Allowed">Yes</span> }
                      @case ('own') { <span class="perm-view" title="Only items they own">Own only</span> }
                      @case ('view') { <span class="perm-view" title="Read-only, assigned projects">View assigned</span> }
                      @default { <span class="perm-no" title="Not allowed">No</span> }
                    }
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
    <p class="muted small" style="margin-top:12px">"Own only" means projects the Project Manager created. "View assigned" means read-only access to projects the user was added to.</p>
  `,
})
export class RolesComponent {
  heads = ['Admins', 'Project Managers', 'Developers', 'Testers', 'DevOps Engineers'];
  rows = ROWS;
  counts = signal<Record<string, number>>({});

  constructor() {
    inject(ApiService).dashboard('admin').subscribe({
      next: (d) => this.counts.set(d.userDistribution),
      error: () => this.counts.set({}),
    });
  }
}
