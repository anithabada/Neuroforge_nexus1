import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { PASSWORD_PATTERN, PageResponse, ROLE_LABELS, RoleName, User, errorMessage } from '../core/models';
import { IconComponent } from '../shared/icon.component';
import { AvatarComponent, PagerComponent } from '../shared/ui';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, IconComponent, AvatarComponent, PagerComponent],
  template: `
    <div class="page-head">
      <div><h1>User Management</h1><p>Create accounts, assign roles and activate or deactivate access.</p></div>
      <button class="btn" (click)="openCreate()"><app-icon name="plus" [size]="16" /> Add user</button>
    </div>

    @if (notice()) { <div class="alert alert-success">{{ notice() }}</div> }
    @if (error()) { <div class="alert alert-error">{{ error() }}</div> }

    <div class="toolbar">
      <div class="search">
        <app-icon name="search" [size]="16" />
        <input type="search" placeholder="Search by name or email" aria-label="Search users" (input)="onSearch($any($event.target).value)" />
      </div>
      <select aria-label="Filter by role" (change)="onRole($any($event.target).value)">
        <option value="">All roles</option>
        @for (r of roleOptions; track r[0]) { <option [value]="r[0]">{{ r[1] }}</option> }
      </select>
    </div>

    <div class="card" style="padding:8px 12px">
      @if (loading()) {
        <div class="state"><div class="spinner"></div>Loading users...</div>
      } @else {
  @if (data(); as d) {
        @if (d.content.length === 0) {
          <div class="state"><h3>No users found</h3><p>Try a different search or role filter.</p></div>
        } @else {
          <div class="table-wrap">
            <table>
              <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th></th></tr></thead>
              <tbody>
                @for (u of d.content; track u.id) {
                  <tr>
                    <td>
                      <div class="person"><app-avatar [name]="u.fullName" />
                        <div><div class="name">{{ u.fullName }}</div><div class="muted small">{{ u.email }}</div></div></div>
                    </td>
                    <td>
                      <select [attr.aria-label]="'Role for ' + u.fullName" [disabled]="u.id === me()?.id" (change)="changeRole(u, $any($event.target).value)">
                        @for (r of roleOptions; track r[0]) { <option [value]="r[0]" [selected]="u.role === r[0]">{{ r[1] }}</option> }
                      </select>
                    </td>
                    <td><span class="badge" [class.b-on]="u.enabled" [class.b-off]="!u.enabled">{{ u.enabled ? 'Active' : 'Inactive' }}</span></td>
                    <td class="muted">{{ u.createdAt | date: 'mediumDate' }}</td>
                    <td style="white-space:nowrap">
                      <button class="btn btn-ghost btn-sm" (click)="openEdit(u)"><app-icon name="edit" [size]="14" /> Edit</button>
                      <button class="btn btn-sm" [class.btn-danger]="u.enabled" [class.btn-ghost]="!u.enabled" [disabled]="u.id === me()?.id"
                              (click)="toggle(u)">{{ u.enabled ? 'Deactivate' : 'Activate' }}</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <app-pager [page]="d.page" [totalPages]="d.totalPages" (pageChange)="goto($event)" />
          <p class="muted small" style="text-align:center;margin-top:8px">{{ d.totalElements }} user(s)</p>
        }
      }
}
    </div>

    @if (showForm()) {
      <div class="modal-backdrop" (click)="closeForm()">
        <div class="modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <h2>{{ editing() ? 'Edit user' : 'Add user' }}</h2>
          @if (formError()) { <div class="alert alert-error">{{ formError() }}</div> }
          <form [formGroup]="form" (ngSubmit)="save()" novalidate>
            <div class="field">
              <label for="fullName">Full name</label>
              <input id="fullName" formControlName="fullName" [class.invalid]="bad('fullName')" />
              @if (bad('fullName')) { <span class="err">Enter the full name (at least 2 characters).</span> }
            </div>
            <div class="field">
              <label for="email">Email</label>
              <input id="email" type="email" formControlName="email" [class.invalid]="bad('email')" />
              @if (bad('email')) { <span class="err">Enter a valid email address.</span> }
            </div>
            @if (!editing()) {
              <div class="field">
                <label for="role">Role</label>
                <select id="role" formControlName="role">
                  @for (r of roleOptions; track r[0]) { <option [value]="r[0]">{{ r[1] }}</option> }
                </select>
              </div>
            }
            <div class="field">
              <label for="password">{{ editing() ? 'Reset password (optional)' : 'Password' }}</label>
              <input id="password" type="password" formControlName="password" autocomplete="new-password" [class.invalid]="bad('password')" />
              @if (bad('password')) { <span class="err">Use 8+ characters with upper case, lower case, a number and a symbol.</span> }
              @if (editing()) { <span class="hint">Leave blank to keep the current password. Use this to help a user who forgot theirs.</span> }
            </div>
            <div class="modal-actions">
              <button type="button" class="btn btn-ghost" (click)="closeForm()">Cancel</button>
              <button class="btn" [disabled]="saving()">{{ saving() ? 'Saving...' : editing() ? 'Save changes' : 'Create user' }}</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class UsersComponent {
  private api = inject(ApiService);
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  me = inject(AuthService).user;

  roleOptions = Object.entries(ROLE_LABELS) as [RoleName, string][];
  q = ''; role = ''; page = 0;
  data = signal<PageResponse<User> | null>(null);
  loading = signal(true);
  error = signal('');
  notice = signal('');
  showForm = signal(false);
  editing = signal<User | null>(null);
  saving = signal(false);
  formError = signal('');
  private timer: ReturnType<typeof setTimeout> | undefined;

  form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    role: ['ROLE_DEVELOPER' as RoleName],
    password: [''],
  });

  constructor() {
    this.load();
    if (this.route.snapshot.queryParamMap.get('create')) this.openCreate();
  }

  load(): void {
    this.loading.set(true);
    this.api.users(this.q, this.role, this.page).subscribe({
      next: (d) => { this.data.set(d); this.loading.set(false); this.error.set(''); },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }

  onSearch(v: string): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.q = v; this.page = 0; this.load(); }, 300);
  }
  onRole(v: string): void { this.role = v; this.page = 0; this.load(); }
  goto(p: number): void { this.page = p; this.load(); }

  bad(name: 'fullName' | 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  openCreate(): void {
    this.editing.set(null);
    this.form.reset({ fullName: '', email: '', role: 'ROLE_DEVELOPER', password: '' });
    this.form.controls.password.setValidators([Validators.required, Validators.pattern(PASSWORD_PATTERN)]);
    this.form.controls.password.updateValueAndValidity();
    this.formError.set('');
    this.showForm.set(true);
  }

  openEdit(u: User): void {
    this.editing.set(u);
    this.form.reset({ fullName: u.fullName, email: u.email, role: u.role, password: '' });
    this.form.controls.password.setValidators([Validators.pattern(PASSWORD_PATTERN)]);
    this.form.controls.password.updateValueAndValidity();
    this.formError.set('');
    this.showForm.set(true);
  }

  closeForm(): void { this.showForm.set(false); }

  save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    const edit = this.editing();
    this.saving.set(true);
    this.formError.set('');
    const req = edit
      ? this.api.updateUser(edit.id, { fullName: v.fullName, email: v.email, password: v.password || undefined })
      : this.api.createUser({ fullName: v.fullName, email: v.email, password: v.password, role: v.role });
    req.subscribe({
      next: () => {
        this.saving.set(false);
        this.showForm.set(false);
        this.flash(edit ? 'User updated.' : 'User created.');
        this.load();
      },
      error: (e) => { this.saving.set(false); this.formError.set(errorMessage(e)); },
    });
  }

  toggle(u: User): void {
    this.api.setUserStatus(u.id, !u.enabled).subscribe({
      next: () => { this.flash(u.enabled ? 'User deactivated.' : 'User activated.'); this.load(); },
      error: (e) => this.error.set(errorMessage(e)),
    });
  }

  changeRole(u: User, role: string): void {
    this.api.setUserRole(u.id, role as RoleName).subscribe({
      next: () => { this.flash(`${u.fullName} is now ${ROLE_LABELS[role as RoleName]}.`); this.load(); },
      error: (e) => { this.error.set(errorMessage(e)); this.load(); },
    });
  }

  private flash(msg: string): void {
    this.error.set('');
    this.notice.set(msg);
    setTimeout(() => this.notice.set(''), 4000);
  }
}
