import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="auth-form" style="min-height:100vh">
      <div class="auth-card">
        <h1>Forgot your password?</h1>
        <p class="sub">Email-based reset is not part of Milestone 1.</p>
        <div class="alert alert-info">
          Ask a workspace Admin to reset it for you: they open <strong>User Management</strong>, choose <strong>Edit</strong> on your account
          and set a new password. You can change it again under <strong>Profile</strong> after you log in.
        </div>
        <a class="btn" routerLink="/login">Back to log in</a>
      </div>
    </div>
  `,
})
export class ForgotPasswordComponent {}
