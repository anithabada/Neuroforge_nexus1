import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Project, errorMessage } from '../core/models';
import { SprintService } from '../core/sprint.service';

@Component({
  selector: 'app-sprint-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="page-head">
      <div><h1>{{ isEdit ? 'Edit sprint' : 'New sprint' }}</h1><p>A sprint is a short, fixed period of work with one goal.</p></div>
    </div>
    @if (loading()) {
      <div class="state"><div class="spinner"></div>Loading...</div>
    } @else {
      @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }
      <form class="card" style="max-width:720px" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="form-grid">
          <div class="field full">
            <label for="sp-project">Project</label>
            @if (isEdit) {
              <input id="sp-project" [value]="projectName()" readonly />
            } @else {
              <select id="sp-project" formControlName="projectId" [class.invalid]="bad('projectId')">
                <option [ngValue]="null">Select a project</option>
                @for (p of projects(); track p.id) { <option [ngValue]="p.id">{{ p.projectName }}</option> }
              </select>
              @if (bad('projectId')) { <span class="err">Choose the project this sprint belongs to.</span> }
            }
          </div>
          <div class="field full">
            <label for="sp-name">Sprint name</label>
            <input id="sp-name" formControlName="name" maxlength="100" placeholder="Sprint 1 - Payment service" [class.invalid]="bad('name')" />
            @if (bad('name')) { <span class="err">Enter a sprint name (up to 100 characters).</span> }
          </div>
          <div class="field full">
            <label for="sp-goal">Sprint goal</label>
            <textarea id="sp-goal" formControlName="goal" maxlength="1000" placeholder="What should the team achieve in this sprint?" [class.invalid]="bad('goal')"></textarea>
            @if (bad('goal')) { <span class="err">Describe the goal of this sprint.</span> }
          </div>
          <div class="field">
            <label for="sp-start">Start date</label>
            <input id="sp-start" type="date" formControlName="startDate" [class.invalid]="bad('startDate')" />
            @if (bad('startDate')) { <span class="err">Choose a start date.</span> }
          </div>
          <div class="field">
            <label for="sp-end">End date</label>
            <input id="sp-end" type="date" formControlName="endDate" [class.invalid]="bad('endDate')" />
            @if (bad('endDate')) { <span class="err">Choose an end date.</span> }
          </div>
        </div>
        <div class="row">
          <button class="btn" [disabled]="saving()">{{ saving() ? 'Saving...' : isEdit ? 'Save changes' : 'Create sprint' }}</button>
          <a class="btn btn-ghost" [routerLink]="base + '/sprints'">Cancel</a>
        </div>
      </form>
    }
  `,
})
export class SprintFormComponent {
  private fb = inject(FormBuilder);
  private sprints = inject(SprintService);
  private api = inject(ApiService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);

  id = Number(this.route.snapshot.paramMap.get('id')) || null;
  isEdit = this.id !== null;
  base = '/' + (this.auth.config()?.slug ?? '');

  projects = signal<Project[]>([]);
  projectName = signal('');
  loading = signal(true);
  saving = signal(false);
  error = signal('');

  form = this.fb.nonNullable.group({
    projectId: [null as number | null, Validators.required],
    name: ['', [Validators.required, Validators.maxLength(100)]],
    goal: ['', [Validators.required, Validators.maxLength(1000)]],
    startDate: ['', Validators.required],
    endDate: ['', Validators.required],
  });

  constructor() {
    if (this.id === null) {
      const preselected = Number(this.route.snapshot.queryParamMap.get('projectId')) || null;
      this.api.projects('', '', 0, 100).subscribe({
        next: (r) => {
          this.projects.set(r.content);
          this.form.controls.projectId.setValue(preselected);
          this.loading.set(false);
        },
        error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
      });
    } else {
      this.form.controls.projectId.setValidators([]);
      this.sprints.get(this.id).subscribe({
        next: (s) => {
          this.projectName.set(s.projectName);
          this.form.patchValue({ projectId: s.projectId, name: s.name, goal: s.goal, startDate: s.startDate, endDate: s.endDate });
          this.loading.set(false);
        },
        error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
      });
    }
  }

  bad(name: 'projectId' | 'name' | 'goal' | 'startDate' | 'endDate'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    if (v.endDate < v.startDate) {
      this.error.set('The end date cannot be before the start date.');
      return;
    }
    this.saving.set(true);
    this.error.set('');
    const payload = { name: v.name, goal: v.goal, startDate: v.startDate, endDate: v.endDate };
    const request = this.id !== null
      ? this.sprints.update(this.id, payload)
      : this.sprints.create({ ...payload, projectId: v.projectId ?? undefined });
    request.subscribe({
      next: (s) => this.router.navigate([this.base, 'sprints', s.id]),
      error: (e) => { this.saving.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
