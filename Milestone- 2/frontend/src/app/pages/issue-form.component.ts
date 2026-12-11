import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { IssueService } from '../core/issue.service';
import { ISSUE_DESCRIPTION_MAX, ISSUE_TITLE_MAX, Project, errorMessage } from '../core/models';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-issue-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  template: `
    <div class="page-head"><div><h1>Report an issue</h1><p>Tell your project team about a problem. Every member of the project is notified.</p></div></div>
    @if (loading()) {
      <div class="state"><div class="spinner"></div>Loading...</div>
    } @else if (projects().length === 0) {
      <div class="card state"><h3>No project to report on</h3><p>You can report issues in projects you belong to. Ask your Project Manager to add you to one.</p></div>
    } @else {
      @if (done()) {
        <div class="alert alert-success" role="status">Issue submitted. Your project team will be notified. <a [routerLink]="base + '/issues'">View all issues</a></div>
      }
      @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }
      <form class="card" style="max-width:720px" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        @if (projects().length > 1) {
          <div class="field">
            <label for="is-project">Project</label>
            <select id="is-project" formControlName="projectId" [class.invalid]="bad('projectId')">
              <option [ngValue]="null">Select a project</option>
              @for (p of projects(); track p.id) { <option [ngValue]="p.id">{{ p.projectName }}</option> }
            </select>
            @if (bad('projectId')) { <span class="err">Choose the project this issue belongs to.</span> }
          </div>
        } @else {
          <p class="muted" style="margin-bottom:12px">Project: <b>{{ projects()[0].projectName }}</b></p>
        }
        <div class="field">
          <label for="is-title">ISSUE</label>
          <input id="is-title" formControlName="title" [attr.maxlength]="titleMax" placeholder="Short title of the problem" [class.invalid]="bad('title')" />
          <span class="hint" style="display:flex;justify-content:space-between"><span>A short title, maximum {{ titleMax }} characters.</span><span>{{ form.controls.title.value.length }} / {{ titleMax }}</span></span>
          @if (bad('title')) { <span class="err">Enter a short issue title (1 to {{ titleMax }} characters).</span> }
        </div>
        <div class="field">
          <label for="is-desc">DESCRIBE</label>
          <textarea id="is-desc" formControlName="description" [attr.maxlength]="descriptionMax" style="min-height:150px"
                    placeholder="Explain the issue you are facing in this project" [class.invalid]="bad('description')"></textarea>
          <span class="hint" style="text-align:right">{{ form.controls.description.value.length }} / {{ descriptionMax }}</span>
          @if (bad('description')) { <span class="err">Describe the issue (up to {{ descriptionMax }} characters).</span> }
        </div>
        <button class="btn" [disabled]="saving()"><app-icon name="send" [size]="16" /> {{ saving() ? 'SUBMITTING...' : 'SUBMIT ISSUE' }}</button>
      </form>
    }
  `,
})
export class IssueFormComponent {
  private fb = inject(FormBuilder);
  private issues = inject(IssueService);
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);

  base = '/' + (this.auth.config()?.slug ?? '');
  titleMax = ISSUE_TITLE_MAX;
  descriptionMax = ISSUE_DESCRIPTION_MAX;

  projects = signal<Project[]>([]);
  loading = signal(true);
  saving = signal(false);
  done = signal(false);
  error = signal('');

  form = this.fb.nonNullable.group({
    projectId: [null as number | null, Validators.required],
    title: ['', [Validators.required, Validators.maxLength(ISSUE_TITLE_MAX)]],
    description: ['', [Validators.required, Validators.maxLength(ISSUE_DESCRIPTION_MAX)]],
  });

  constructor() {
    const preselected = Number(this.route.snapshot.queryParamMap.get('projectId')) || null;
    this.api.projects('', '', 0, 100).subscribe({
      next: (r) => {
        this.projects.set(r.content);
        const pick = r.content.find((p) => p.id === preselected)?.id ?? (r.content.length === 1 ? r.content[0].id : null);
        this.form.controls.projectId.setValue(pick);
        this.loading.set(false);
      },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  bad(name: 'projectId' | 'title' | 'description'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    if (v.projectId === null || v.title.trim().length === 0 || v.description.trim().length === 0) return;
    this.saving.set(true);
    this.error.set('');
    this.done.set(false);
    this.issues.report(v.projectId, v.title.trim(), v.description.trim()).subscribe({
      next: () => {
        this.saving.set(false);
        this.done.set(true);
        this.form.patchValue({ title: '', description: '' });
        this.form.markAsUntouched();
      },
      error: (e) => { this.saving.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
