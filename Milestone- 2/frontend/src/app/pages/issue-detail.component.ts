import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { IssueService } from '../core/issue.service';
import { Issue, errorMessage } from '../core/models';
import { IconComponent } from '../shared/icon.component';
import { AvatarComponent } from '../shared/ui';

@Component({
  selector: 'app-issue-detail',
  standalone: true,
  imports: [RouterLink, DatePipe, IconComponent, AvatarComponent],
  template: `
    <p style="margin-bottom:12px"><a [routerLink]="base + '/issues'"><app-icon name="left" [size]="14" /> Back to issues</a></p>
    @if (loading()) {
      <div class="state"><div class="spinner"></div>Loading issue...</div>
    } @else if (error()) {
      <div class="card state"><h3>Cannot open this issue</h3><p>{{ error() }}</p><a class="btn" [routerLink]="base + '/issues'">Back to issues</a></div>
    } @else {
      @if (issue(); as i) {
        <div class="card" style="max-width:820px">
          <span class="chip">{{ i.projectName }}</span>
          <h1 style="margin:10px 0">{{ i.title }}</h1>
          <div class="row small muted" style="gap:8px;margin-bottom:16px"><app-avatar [name]="i.reporter.fullName" [small]="true" /> Reported by {{ i.reporter.fullName }} &middot; {{ i.createdAt | date: 'medium' }}</div>
          <p class="pre">{{ i.description }}</p>
        </div>
      }
    }
  `,
})
export class IssueDetailComponent {
  private issues = inject(IssueService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);

  base = '/' + (this.auth.config()?.slug ?? '');
  issue = signal<Issue | null>(null);
  loading = signal(true);
  error = signal('');

  constructor() {
    this.issues.get(Number(this.route.snapshot.paramMap.get('id'))).subscribe({
      next: (i) => { this.issue.set(i); this.loading.set(false); },
      error: (e) => { this.error.set(errorMessage(e)); this.loading.set(false); },
    });
  }
}
