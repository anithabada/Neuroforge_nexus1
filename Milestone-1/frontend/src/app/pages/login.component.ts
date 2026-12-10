import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { errorMessage } from '../core/models';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  template: `
    <div class="auth-wrap">
      <section class="auth-side">
        <a class="brand" routerLink="/"><span class="mark"><app-icon name="layers" [size]="18" /></span> NeuroForge Nexus</a>
        <div>
          <h2>Plan, build, test, release and monitor in one workspace.</h2>
          <ul>
            <li>One login, five role-based workspaces</li>
            <li>Projects, teams and permissions in one place</li>
            <li>Every action checked on the server</li>
          </ul>
        </div>
        <span class="small">Enterprise Software Lifecycle and DevOps Management System</span>
      </section>

      <section class="auth-form">
        <div class="auth-card">
          <h1>Welcome back</h1>
          <p class="sub">Log in to continue to your workspace.</p>

          @if (registered) { <div class="alert alert-success">Account created. Log in to continue.</div> }
          @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="field">
              <label for="email">Email</label>
              <input id="email" type="email" formControlName="email" autocomplete="username" [class.invalid]="bad('email')" />
              @if (bad('email')) { <span class="err">Enter a valid email address.</span> }
            </div>
            <div class="field">
              <label for="password">Password</label>
              <input id="password" type="password" formControlName="password" autocomplete="current-password" [class.invalid]="bad('password')" />
              @if (bad('password')) { <span class="err">Enter your password.</span> }
            </div>
            <div class="row" style="justify-content:space-between;margin-bottom:16px">
              <label class="check"><input type="checkbox" formControlName="remember" /> Remember me</label>
              <a routerLink="/forgot-password">Forgot password?</a>
            </div>
            <button class="btn btn-lg" style="width:100%" [disabled]="loading()">{{ loading() ? 'Logging in...' : 'Log in' }}</button>
          </form>

          <p class="muted" style="margin-top:18px;text-align:center">New here? <a routerLink="/register">Create an account</a></p>

          <div class="demo-box">
            <div class="label" style="margin-bottom:8px">Local demo accounts</div>
            <div class="chips">
              @for (d of demos; track d.email) { <button type="button" class="chip" (click)="fill(d.email)">{{ d.label }}</button> }
            </div>
            <p class="hint" style="margin-top:8px">Click a role to fill the email. The password is DEMO_PASSWORD from your .env file (see README).</p>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  registered = inject(ActivatedRoute).snapshot.queryParamMap.has('registered');

  loading = signal(false);
  error = signal('');
  demos = [
    { label: 'Admin', email: 'admin@neuroforge.local' },
    { label: 'Project Manager', email: 'manager@neuroforge.local' },
    { label: 'Developer', email: 'developer@neuroforge.local' },
    { label: 'Tester', email: 'tester@neuroforge.local' },
    { label: 'DevOps', email: 'devops@neuroforge.local' },
  ];

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
    remember: [false],
  });

  bad(n: 'email' | 'password'): boolean {
    const c = this.form.controls[n];
    return c.invalid && c.touched;
  }

  fill(email: string): void {
    this.form.patchValue({ email });
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.loading.set(true);
    this.error.set('');
    this.auth.login(v.email, v.password, v.remember).subscribe({
      next: () => this.router.navigateByUrl(this.auth.home()),
      error: (e) => { this.loading.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
