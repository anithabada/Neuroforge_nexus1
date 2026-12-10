import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { PASSWORD_PATTERN, errorMessage } from '../core/models';
import { IconComponent } from '../shared/icon.component';

function match(g: AbstractControl): ValidationErrors | null {
  return g.get('password')?.value === g.get('confirmPassword')?.value ? null : { mismatch: true };
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  template: `
    <div class="auth-wrap">
      <section class="auth-side">
        <a class="brand" routerLink="/"><span class="mark"><app-icon name="layers" [size]="18" /></span> NeuroForge Nexus</a>
        <div>
          <h2>Join your team's software workspace.</h2>
          <ul>
            <li>New accounts start as Developers</li>
            <li>An Admin can change your role later</li>
            <li>Passwords are stored as secure hashes</li>
          </ul>
        </div>
        <span class="small">Enterprise Software Lifecycle and DevOps Management System</span>
      </section>

      <section class="auth-form">
        <div class="auth-card">
          <h1>Create your account</h1>
          <p class="sub">It takes less than a minute.</p>
          @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="field">
              <label for="fullName">Full name</label>
              <input id="fullName" formControlName="fullName" autocomplete="name" [class.invalid]="bad('fullName')" />
              @if (bad('fullName')) { <span class="err">Enter your full name (at least 2 characters).</span> }
            </div>
            <div class="field">
              <label for="email">Email</label>
              <input id="email" type="email" formControlName="email" autocomplete="email" [class.invalid]="bad('email')" />
              @if (bad('email')) { <span class="err">Enter a valid email address.</span> }
            </div>
            <div class="field" style="margin-bottom:8px">
              <label for="password">Password</label>
              <input id="password" type="password" formControlName="password" autocomplete="new-password" [class.invalid]="bad('password')" />
            </div>
            <ul class="pw-rules" aria-label="Password requirements">
              <li [class.ok]="rules().length">8+ characters</li>
              <li [class.ok]="rules().upper">Upper case letter</li>
              <li [class.ok]="rules().lower">Lower case letter</li>
              <li [class.ok]="rules().digit">A number</li>
              <li [class.ok]="rules().symbol">A symbol</li>
            </ul>
            <div class="field">
              <label for="confirm">Confirm password</label>
              <input id="confirm" type="password" formControlName="confirmPassword" autocomplete="new-password"
                     [class.invalid]="form.hasError('mismatch') && form.controls.confirmPassword.touched" />
              @if (form.hasError('mismatch') && form.controls.confirmPassword.touched) { <span class="err">Passwords do not match.</span> }
            </div>
            <button class="btn btn-lg" style="width:100%" [disabled]="loading()">{{ loading() ? 'Creating account...' : 'Create account' }}</button>
          </form>
          <p class="muted" style="margin-top:18px;text-align:center">Already registered? <a routerLink="/login">Log in</a></p>
        </div>
      </section>
    </div>
  `,
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  loading = signal(false);
  error = signal('');

  form = this.fb.nonNullable.group(
    {
      fullName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.pattern(PASSWORD_PATTERN)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: match },
  );

  private pw = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  rules = computed(() => {
    const p = this.pw() ?? '';
    return { length: p.length >= 8, upper: /[A-Z]/.test(p), lower: /[a-z]/.test(p), digit: /\d/.test(p), symbol: /[^A-Za-z0-9]/.test(p) };
  });

  bad(n: 'fullName' | 'email' | 'password'): boolean {
    const c = this.form.controls[n];
    return c.invalid && c.touched;
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.loading.set(true);
    this.error.set('');
    this.auth.register(v.fullName, v.email, v.password, v.confirmPassword).subscribe({
      next: () => this.router.navigate(['/login'], { queryParams: { registered: 1 } }),
      error: (e) => { this.loading.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
