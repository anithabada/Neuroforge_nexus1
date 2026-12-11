import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { PRIORITIES, Priority, Project, ROLE_LABELS, STORY_POINT_SCALE, Sprint, TASK_TYPES, TASK_TYPE_LABELS, TaskType, User, errorMessage } from '../core/models';
import { SprintService } from '../core/sprint.service';
import { TaskService } from '../core/task.service';

@Component({
  selector: 'app-task-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="page-head">
      <div>
        <h1>{{ isEdit ? 'Edit task' : isTester ? 'Report a bug' : 'New task' }}</h1>
        <p>{{ isTester ? 'The Project Manager reviews and assigns every reported bug.' : 'Describe the work, estimate it and (optionally) assign it.' }}</p>
      </div>
    </div>
    @if (loading()) {
      <div class="state"><div class="spinner"></div>Loading...</div>
    } @else {
      @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }
      <form class="card" style="max-width:860px" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="form-grid">
          <div class="field">
            <label for="tk-project">Project</label>
            @if (isEdit) {
              <input id="tk-project" [value]="projectName()" readonly />
            } @else {
              <select id="tk-project" formControlName="projectId" [class.invalid]="bad('projectId')">
                <option [ngValue]="null">Select a project</option>
                @for (p of projects(); track p.id) { <option [ngValue]="p.id">{{ p.projectName }}</option> }
              </select>
              @if (bad('projectId')) { <span class="err">Choose a project.</span> }
            }
          </div>
          <div class="field">
            <label for="tk-sprint">Sprint</label>
            <select id="tk-sprint" formControlName="sprintId" [class.invalid]="bad('sprintId')">
              <option [ngValue]="null">Select a sprint</option>
              @for (s of sprints(); track s.id) { <option [ngValue]="s.id">{{ s.name }} ({{ s.status === 'ACTIVE' ? 'active' : 'planned' }})</option> }
            </select>
            @if (bad('sprintId')) { <span class="err">Choose an open sprint.</span> }
            @if (!loadingSprints() && sprints().length === 0 && form.controls.projectId.value !== null) { <span class="hint">This project has no planned or active sprint yet.</span> }
          </div>
          <div class="field full">
            <label for="tk-title">Title</label>
            <input id="tk-title" formControlName="title" maxlength="150" [class.invalid]="bad('title')" />
            @if (bad('title')) { <span class="err">Enter a task title (up to 150 characters).</span> }
          </div>
          <div class="field full">
            <label for="tk-desc">Description</label>
            <textarea id="tk-desc" formControlName="description" maxlength="4000"></textarea>
          </div>
          <div class="field">
            <label for="tk-type">Type</label>
            <select id="tk-type" formControlName="type">
              @for (t of types; track t) { <option [value]="t">{{ typeLabel(t) }}</option> }
            </select>
            @if (isTester) { <span class="hint">Testers can only report bugs.</span> }
          </div>
          <div class="field">
            <label for="tk-priority">Priority</label>
            <select id="tk-priority" formControlName="priority">
              @for (p of priorities; track p) { <option [value]="p">{{ cap(p) }}</option> }
            </select>
          </div>
          <div class="field">
            <label for="tk-points">Story points</label>
            <select id="tk-points" formControlName="storyPoints">
              @for (n of points; track n) { <option [ngValue]="n">{{ n }}</option> }
            </select>
            <span class="hint">Effort estimate: 0, 1, 2, 3, 5, 8 or 13.</span>
          </div>
          <div class="field">
            <label for="tk-due">Due date (optional)</label>
            <input id="tk-due" type="date" formControlName="dueDate" />
          </div>
          @if (canAssign) {
            <div class="field full">
              <label for="tk-assignee">Assign to</label>
              <select id="tk-assignee" formControlName="assigneeId">
                <option [ngValue]="null">Unassigned</option>
                @for (m of members(); track m.id) { <option [ngValue]="m.id">{{ m.fullName }} - {{ roleLabel(m.role) }}</option> }
              </select>
              <span class="hint">Only members of the selected project can be assigned.</span>
            </div>
          }
        </div>
        <div class="row">
          <button class="btn" [disabled]="saving()">{{ saving() ? 'Saving...' : isEdit ? 'Save changes' : isTester ? 'Submit bug' : 'Create task' }}</button>
          <a class="btn btn-ghost" [routerLink]="base + '/tasks'">Cancel</a>
        </div>
      </form>
    }
  `,
})
export class TaskFormComponent {
  private fb = inject(FormBuilder);
  private tasks = inject(TaskService);
  private sprintApi = inject(SprintService);
  private api = inject(ApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);

  id = Number(this.route.snapshot.paramMap.get('id')) || null;
  isEdit = this.id !== null;
  base = '/' + (this.auth.config()?.slug ?? '');
  isTester = this.auth.user()?.role === 'ROLE_TESTER';
  canAssign = !this.isTester && !this.isEdit;
  types = TASK_TYPES;
  priorities = PRIORITIES;
  points = STORY_POINT_SCALE;

  projects = signal<Project[]>([]);
  sprints = signal<Sprint[]>([]);
  members = signal<User[]>([]);
  projectName = signal('');
  loading = signal(true);
  loadingSprints = signal(false);
  saving = signal(false);
  error = signal('');

  form = this.fb.nonNullable.group({
    projectId: [null as number | null, Validators.required],
    sprintId: [null as number | null, Validators.required],
    title: ['', [Validators.required, Validators.maxLength(150)]],
    description: [''],
    type: ['FEATURE' as TaskType],
    priority: ['MEDIUM' as Priority],
    storyPoints: [3],
    dueDate: [''],
    assigneeId: [null as number | null],
  });

  constructor() {
    if (this.isTester) {
      this.form.controls.type.setValue('BUG');
      this.form.controls.type.disable();
    }
    if (this.id === null) {
      this.api.projects('', '', 0, 100).subscribe({
        next: (r) => {
          this.projects.set(r.content);
          const q = this.route.snapshot.queryParamMap;
          const type = q.get('type');
          if (type === 'BUG' || (!this.isTester && TASK_TYPES.includes(type as TaskType))) this.form.controls.type.setValue(type as TaskType);
          const projectId = Number(q.get('projectId')) || null;
          this.pendingSprint = Number(q.get('sprintId')) || null;      // remembered so onProject() can preselect it
          this.form.controls.projectId.valueChanges.subscribe((pid) => this.onProject(pid));
          this.form.controls.projectId.setValue(projectId);
          this.loading.set(false);
        },
        error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
      });
    } else {
      this.form.controls.projectId.setValidators([]);
      this.tasks.get(this.id).subscribe({
        next: (t) => {
          this.projectName.set(t.projectName);
          this.loadSprints(t.projectId, t.sprintId);
          this.form.patchValue({
            projectId: t.projectId, sprintId: t.sprintId, title: t.title, description: t.description ?? '', type: t.type,
            priority: t.priority, storyPoints: t.storyPoints, dueDate: t.dueDate ?? '',
          });
          this.loading.set(false);
        },
        error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
      });
    }
  }

  private pendingSprint: number | null = null;

  roleLabel(r: keyof typeof ROLE_LABELS): string { return ROLE_LABELS[r]; }
  typeLabel(t: TaskType): string { return TASK_TYPE_LABELS[t]; }
  cap(p: Priority): string { return p.charAt(0) + p.slice(1).toLowerCase(); }

  bad(name: 'projectId' | 'sprintId' | 'title'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  private onProject(projectId: number | null): void {
    this.sprints.set([]);
    this.members.set([]);
    this.form.controls.sprintId.setValue(null);
    this.form.controls.assigneeId.setValue(null);
    if (projectId === null) return;
    this.loadSprints(projectId, this.pendingSprint);
    this.pendingSprint = null;
    if (this.canAssign) {
      this.api.project(projectId).subscribe({
        next: (p) => this.members.set(p.members),
        error: () => this.members.set([]),
      });
    }
  }

  private loadSprints(projectId: number, select: number | null): void {
    this.loadingSprints.set(true);
    this.sprintApi.forProject(projectId).subscribe({
      next: (list) => {
        const open = list.filter((s) => s.status !== 'COMPLETED');
        this.sprints.set(open);
        this.loadingSprints.set(false);
        if (select !== null && open.some((s) => s.id === select)) this.form.controls.sprintId.setValue(select);
        else if (select === null && !this.isEdit) {
          const active = open.find((s) => s.status === 'ACTIVE');
          if (active) this.form.controls.sprintId.setValue(active.id);
        }
      },
      error: (e) => { this.loadingSprints.set(false); this.error.set(errorMessage(e)); },
    });
  }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    if (v.sprintId === null) return;
    this.saving.set(true);
    this.error.set('');
    const common = {
      sprintId: v.sprintId, title: v.title, description: v.description.trim() ? v.description : null,
      type: v.type, priority: v.priority, storyPoints: v.storyPoints, dueDate: v.dueDate || null,
    };
    const request = this.id !== null
      ? this.tasks.update(this.id, common)
      : this.tasks.create({ ...common, assigneeId: this.canAssign ? v.assigneeId : null });
    request.subscribe({
      next: (t) => this.router.navigate([this.base, 'tasks', t.id]),
      error: (e) => { this.saving.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
