import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { ROLE_LABELS } from '../core/models';
import { NavItem } from '../core/role-config';
import { IconComponent } from '../shared/icon.component';
import { AvatarComponent } from '../shared/ui';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, IconComponent, AvatarComponent],
  template: `
    @if (cfg(); as c) {
      <div class="app-shell">
        <aside class="sidebar" [class.open]="menuOpen()" aria-label="Main navigation">
          <a class="brand" routerLink="/">
            <span class="mark"><app-icon name="layers" [size]="18" /></span> NeuroForge Nexus
          </a>
          <div class="role-chip">{{ c.label }} workspace</div>
          <nav>
            @for (item of c.nav; track item.path) {
              <a class="nav-link" [class.active]="isActive(item)" [routerLink]="'/' + c.slug + '/' + item.path"
                 (click)="menuOpen.set(false)">
                <app-icon [name]="item.icon" /> {{ item.label }}
              </a>
            }
          </nav>
          <span class="nav-spacer"></span>
          <button class="nav-link" (click)="auth.logout()"><app-icon name="logout" /> Logout</button>
        </aside>
        <div class="scrim" [class.open]="menuOpen()" (click)="menuOpen.set(false)"></div>

        <div class="main">
          <header class="topbar">
            <button class="icon-btn menu-btn" (click)="menuOpen.set(true)" aria-label="Open menu"><app-icon name="menu" /></button>
            <span class="title">{{ pageTitle() }}</span>
            @if (auth.user(); as u) {
              <span class="right row">
                <span class="who" style="text-align:right">
                  <div style="font-weight:600">{{ u.fullName }}</div>
                  <div class="muted small">{{ roleLabel(u.role) }}</div>
                </span>
                <app-avatar [name]="u.fullName" />
              </span>
            }
          </header>
          <main class="content"><router-outlet /></main>
        </div>
      </div>
    }
  `,
})
export class ShellComponent {
  auth = inject(AuthService);
  private router = inject(Router);
  cfg = computed(() => this.auth.config());
  menuOpen = signal(false);
  private url = signal(this.router.url);

  pageTitle = computed(() => {
    const c = this.cfg();
    if (!c) return '';
    const active = c.nav.find((n) => this.isActive(n));
    if (active) return active.label;
    const u = this.path();
    if (u.endsWith('/projects/new')) return 'Create Project';
    if (u.endsWith('/edit')) return 'Edit Project';
    return 'Project Details';
  });

  constructor() {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe((e) => this.url.set(e.urlAfterRedirects));
  }

  roleLabel(role: keyof typeof ROLE_LABELS): string {
    return ROLE_LABELS[role];
  }

  private path(): string {
    return this.url().split(/[?#]/)[0];
  }

  isActive(item: NavItem): boolean {
    const c = this.cfg();
    if (!c) return false;
    const full = `/${c.slug}/${item.path}`;
    const u = this.path();
    if (u === full) return true;
    // the "projects" menu item also covers project detail/edit pages, but not "projects/new"
    return item.path === 'projects' && u.startsWith(full + '/') && !u.endsWith('/projects/new');
  }
}
