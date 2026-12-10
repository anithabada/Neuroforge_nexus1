import { Component } from '@angular/core';
import { ProfileComponent } from './profile.component';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [ProfileComponent],
  template: `
    <div class="page-head"><div><h1>Settings</h1><p>Your account and how this workspace is set up.</p></div></div>
    <div class="stack">
      <app-profile />
      <div class="card" style="max-width:640px">
        <h2 style="margin-bottom:12px">Workspace</h2>
        <dl class="meta">
          <div><dt>Platform</dt><dd>NeuroForge Nexus</dd></div>
          <div><dt>Release</dt><dd>Milestone 1 (Weeks 1-2)</dd></div>
          <div><dt>Sign-in</dt><dd>Email and password with JWT sessions</dd></div>
          <div><dt>Password recovery</dt><dd>Admin resets the password in User Management</dd></div>
          <div><dt>New sign-ups</dt><dd>Receive the Developer role</dd></div>
          <div><dt>Role changes</dt><dd>Admin only</dd></div>
        </dl>
      </div>
    </div>
  `,
})
export class SettingsComponent {}
