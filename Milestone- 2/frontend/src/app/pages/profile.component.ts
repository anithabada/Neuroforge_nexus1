import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { PASSWORD_PATTERN, ROLE_LABELS, errorMessage } from '../core/models';

function passwordsMatch(g: AbstractControl): ValidationErrors | null {
  const n = g.get('newPassword')?.value;
  const c = g.get('confirmPassword')?.value;
  return n && n !== c ? { mismatch: true } : null;
}

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="card" style="max-width:640px">
      <h2 style="margin-bottom:14px">My profile</h2>
      @if (ok()) { <div class="alert alert-success">{{ ok() }}</div> }
      @if (error()) { <div class="alert alert-error">{{ error() }}</div> }
      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="form-grid">
          <div class="field full">
            <label for="pf-name">Full name</label>
            <input id="pf-name" formControlName="fullName" [class.invalid]="form.controls.fullName.invalid && form.controls.fullName.touched" />
            @if (form.controls.fullName.invalid && form.controls.fullName.touched) { <span class="err">Enter your full name (at least 2 characters).</span> }
          </div>
          <div class="field"><label>Email</label><input [value]="email" readonly /></div>
          <div class="field"><label>Role</label><input [value]="roleLabel" readonly /></div>
          <div class="full"><h3 style="margin:6px 0 10px">Change password (optional)</h3></div>
          <div class="field full">
            <label for="pf-cur">Current password</label>
            <input id="pf-cur" type="password" formControlName="currentPassword" autocomplete="current-password" />
          </div>
          <div class="field">
            <label for="pf-new">New password</label>
            <input id="pf-new" type="password" formControlName="newPassword" autocomplete="new-password" [class.invalid]="form.controls.newPassword.invalid && form.controls.newPassword.touched" />
            @if (form.controls.newPassword.invalid && form.controls.newPassword.touched) { <span class="err">Use 8+ characters with upper case, lower case, a number and a symbol.</span> }
          </div>
          <div class="field">
            <label for="pf-conf">Confirm new password</label>
            <input id="pf-conf" type="password" formControlName="confirmPassword" autocomplete="new-password" />
            @if (form.hasError('mismatch') && form.controls.confirmPassword.touched) { <span class="err">Passwords do not match.</span> }
          </div>
        </div>
        <button class="btn" [disabled]="saving()">{{ saving() ? 'Saving...' : 'Save profile' }}</button>
      </form>
    </div>
  `,
})
export class ProfileComponent {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private auth = inject(AuthService);

  email = this.auth.user()?.email ?? '';
  roleLabel = this.auth.user() ? ROLE_LABELS[this.auth.user()!.role] : '';
  saving = signal(false);
  ok = signal('');
  error = signal('');

  form = this.fb.nonNullable.group(
    {
      fullName: [this.auth.user()?.fullName ?? '', [Validators.required, Validators.minLength(2)]],
      currentPassword: [''],
      newPassword: ['', [Validators.pattern(PASSWORD_PATTERN)]],
      confirmPassword: [''],
    },
    { validators: passwordsMatch },
  );

  save(): void {
    this.form.markAllAsTouched();
    const v = this.form.getRawValue();
    if (this.form.invalid) return;
    if (v.newPassword && !v.currentPassword) {
      this.error.set('Enter your current password to set a new one.');
      return;
    }
    this.saving.set(true);
    this.ok.set('');
    this.error.set('');
    this.api.updateProfile({ fullName: v.fullName, currentPassword: v.currentPassword || undefined, newPassword: v.newPassword || undefined }).subscribe({
      next: (u) => {
        this.auth.updateUser(u);
        this.form.patchValue({ currentPassword: '', newPassword: '', confirmPassword: '' });
        this.form.markAsUntouched();
        this.saving.set(false);
        this.ok.set('Profile saved.');
      },
      error: (e) => { this.saving.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
