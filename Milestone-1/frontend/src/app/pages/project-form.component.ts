import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { PRIORITIES, PROJECT_TYPES, Priority, ProjectPayload, ProjectStatus, ROLE_LABELS, STATUSES, STATUS_LABELS, User, errorMessage } from '../core/models';

@Component({
  selector: 'app-project-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="page-head">
      <div><h1>{{ isEdit ? 'Edit project' : 'Create project' }}</h1><p>{{ isEdit ? 'Update the details and team.' : 'Describe the project and choose who works on it.' }}</p></div>
    </div>

    @if (loading()) {
      <div class="state"><div class="spinner"></div>Loading...</div>
    } @else {
      @if (error()) { <div class="alert alert-error">{{ error() }}</div> }
      <form [formGroup]="form" (ngSubmit)="save()" novalidate class="stack" style="max-width:900px">
        <div class="card">
          <h2 style="margin-bottom:14px">Project details</h2>
          <div class="form-grid">
            <div class="field full">
              <label for="pn">Project name</label>
              <input id="pn" formControlName="projectName" [class.invalid]="bad('projectName')" />
              @if (bad('projectName')) { <span class="err">Enter a project name (up to 150 characters).</span> }
            </div>
            <div class="field full">
              <label for="pd">Project description</label>
              <textarea id="pd" formControlName="description" [class.invalid]="bad('description')"></textarea>
              @if (bad('description')) { <span class="err">Describe what the project is about.</span> }
            </div>
            <div class="field">
              <label for="pt">Project type</label>
              <select id="pt" formControlName="projectType">@for (t of types; track t) { <option [value]="t">{{ t }}</option> }</select>
            </div>
            <div class="field">
              <label for="ts">Technology stack</label>
              <input id="ts" formControlName="technologyStack" placeholder="Angular, Spring Boot, PostgreSQL" [class.invalid]="bad('technologyStack')" />
              @if (bad('technologyStack')) { <span class="err">List at least one technology.</span> }
              @else { <span class="hint">Separate technologies with commas.</span> }
            </div>
            <div class="field">
              <label for="sd">Start date</label>
              <input id="sd" type="date" formControlName="startDate" [class.invalid]="bad('startDate')" />
              @if (bad('startDate')) { <span class="err">Choose a start date.</span> }
            </div>
            <div class="field">
              <label for="ed">Expected end date</label>
              <input id="ed" type="date" formControlName="endDate" [class.invalid]="bad('endDate')" />
              @if (bad('endDate')) { <span class="err">Choose an end date.</span> }
            </div>
            <div class="field">
              <label for="pp">Priority</label>
              <select id="pp" formControlName="priority">@for (p of priorities; track p) { <option [value]="p">{{ cap(p) }}</option> }</select>
            </div>
            <div class="field">
              <label for="ps">Status</label>
              <select id="ps" formControlName="status">@for (s of statuses; track s) { <option [value]="s">{{ statusLabel(s) }}</option> }</select>
            </div>
            @if (isAdmin) {
              <div class="field full">
                <label for="pm">Project manager</label>
                <select id="pm" formControlName="managerId" [class.invalid]="bad('managerId')">
                  <option [ngValue]="null">Select a project manager</option>
                  @for (m of managers(); track m.id) { <option [ngValue]="m.id">{{ m.fullName }} ({{ m.email }})</option> }
                </select>
                @if (bad('managerId')) { <span class="err">Choose who manages this project.</span> }
                @if (managers().length === 0) { <span class="hint">No active Project Managers exist yet. Give a user that role in User Management first.</span> }
              </div>
            }
            <div class="field full">
              <label for="pr">Requirements (optional)</label>
              <textarea id="pr" formControlName="requirements" placeholder="One requirement per line. Testers see this list."></textarea>
            </div>
          </div>
        </div>

        <div class="card">
          <h2 style="margin-bottom:4px">Team members</h2>
          <p class="muted" style="margin-bottom:12px">Developers, Testers and DevOps Engineers who will work on this project.</p>
          @if (assignable().length === 0) {
            <p class="muted">No active team members are available yet.</p>
          }
          <div class="grid cols-2" style="gap:8px">
            @for (u of assignable(); track u.id) {
              <label class="check">
                <input type="checkbox" [checked]="selected().has(u.id)" (change)="toggle(u.id)" />
                <span>{{ u.fullName }} <span class="muted small">{{ roleLabel(u.role) }}</span></span>
              </label>
            }
          </div>
        </div>

        <div class="row">
          <button class="btn" [disabled]="saving()">{{ saving() ? 'Saving...' : isEdit ? 'Save changes' : 'Create project' }}</button>
          <a class="btn btn-ghost" [routerLink]="base + '/projects'">Cancel</a>
        </div>
      </form>
    }
  `,
})
export class ProjectFormComponent {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);

  id = Number(this.route.snapshot.paramMap.get('id')) || null;
  isEdit = this.id !== null;
  cfg = this.auth.config();
  base = '/' + (this.cfg?.slug ?? '');
  isAdmin = this.cfg?.role === 'ROLE_ADMIN';
  types = PROJECT_TYPES;
  priorities = PRIORITIES;
  statuses = STATUSES;

  loading = signal(true);
  saving = signal(false);
  error = signal('');
  assignable = signal<User[]>([]);
  managers = signal<User[]>([]);
  selected = signal<Set<number>>(new Set());

  form = this.fb.nonNullable.group({
    projectName: ['', [Validators.required, Validators.maxLength(150)]],
    description: ['', Validators.required],
    projectType: [PROJECT_TYPES[0]],
    technologyStack: ['', Validators.required],
    startDate: ['', Validators.required],
    endDate: ['', Validators.required],
    priority: ['MEDIUM' as Priority],
    status: ['PLANNING' as ProjectStatus],
    requirements: [''],
    managerId: [null as number | null],
  });

  constructor() {
    if (this.isAdmin) {
      this.form.controls.managerId.addValidators(Validators.required);
      this.api.users('', 'ROLE_PROJECT_MANAGER', 0, 100).subscribe({
        next: (r) => this.managers.set(r.content.filter((u) => u.enabled)),
        error: (e) => this.error.set(errorMessage(e)),
      });
    }
    this.api.assignableUsers().subscribe({
      next: (u) => this.assignable.set(u),
      error: (e) => this.error.set(errorMessage(e)),
    });
    if (this.id !== null) {
      this.api.project(this.id).subscribe({
        next: (p) => {
          this.form.patchValue({
            projectName: p.projectName, description: p.description, projectType: p.projectType,
            technologyStack: p.technologyStack, startDate: p.startDate, endDate: p.endDate,
            priority: p.priority, status: p.status, requirements: p.requirements ?? '', managerId: p.manager.id,
          });
          this.selected.set(new Set(p.members.map((m) => m.id)));
          this.loading.set(false);
        },
        error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
      });
    } else {
      this.loading.set(false);
    }
  }

  bad(name: 'projectName' | 'description' | 'technologyStack' | 'startDate' | 'endDate' | 'managerId'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  cap(p: Priority): string { return p.charAt(0) + p.slice(1).toLowerCase(); }
  statusLabel(s: ProjectStatus): string { return STATUS_LABELS[s]; }
  roleLabel(r: keyof typeof ROLE_LABELS): string { return ROLE_LABELS[r]; }

  toggle(userId: number): void {
    const next = new Set(this.selected());
    if (next.has(userId)) next.delete(userId); else next.add(userId);
    this.selected.set(next);
  }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    if (v.endDate < v.startDate) {
      this.error.set('The expected end date cannot be before the start date.');
      return;
    }
    const payload: ProjectPayload = {
      projectName: v.projectName, description: v.description, projectType: v.projectType,
      technologyStack: v.technologyStack, startDate: v.startDate, endDate: v.endDate,
      priority: v.priority, status: v.status, requirements: v.requirements || null,
      managerId: this.isAdmin ? v.managerId : null, memberIds: [...this.selected()],
    };
    this.saving.set(true);
    this.error.set('');
    const req = this.id !== null ? this.api.updateProject(this.id, payload) : this.api.createProject(payload);
    req.subscribe({
      next: (p) => this.router.navigate([this.base, 'projects', p.id]),
      error: (e) => { this.saving.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
