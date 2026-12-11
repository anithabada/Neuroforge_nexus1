import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, interval } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { ROLE_LABELS } from '../core/models';
import { NotificationService } from '../core/notification.service';
import { NavItem } from '../core/role-config';
import { BrandLogoComponent } from '../shared/brand-logo.component';
import { IconComponent } from '../shared/icon.component';
import { AvatarComponent } from '../shared/ui';

const COLLAPSED_KEY = 'nexus.sidebar.collapsed';
/** Menu entries that own sub-pages (/sprints/5, /tasks/new, ...), so they stay highlighted there. */
const SECTION_ROOTS = ['projects', 'sprints', 'tasks', 'issues'];

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, IconComponent, AvatarComponent, BrandLogoComponent],
  template: `
    @if (cfg(); as c) {
      <div class="app-shell" [class.collapsed]="collapsed()">
        <aside class="sidebar" [class.open]="menuOpen()" aria-label="Main navigation">
          <a class="brand" routerLink="/" aria-label="NeuroForge Nexus home"><app-brand-logo [showText]="!collapsed() || menuOpen()" /></a>
          <div class="role-chip">{{ c.label }} workspace</div>
          <nav>
            @for (item of c.nav; track item.path) {
              <a class="nav-link" [class.active]="isActive(item)" [routerLink]="'/' + c.slug + '/' + item.path"
                 [attr.data-label]="item.label" [attr.aria-label]="item.label" (click)="menuOpen.set(false)">
                <app-icon [name]="item.icon" /> <span class="nav-label">{{ item.label }}</span>
              </a>
            }
          </nav>
          <span class="nav-spacer"></span>
          <button class="nav-link collapse-btn" (click)="toggleCollapsed()" data-label="Expand menu"
                  [attr.aria-label]="collapsed() ? 'Expand menu' : 'Collapse menu'">
            <app-icon name="panel-left" /> <span class="nav-label">{{ collapsed() ? 'Expand' : 'Collapse' }}</span>
          </button>
          <button class="nav-link" (click)="auth.logout()" data-label="Logout" aria-label="Logout"><app-icon name="logout" /> <span class="nav-label">Logout</span></button>
        </aside>
        <div class="scrim" [class.open]="menuOpen()" (click)="menuOpen.set(false)"></div>

        <div class="main">
          <header class="topbar">
            <button class="icon-btn menu-btn" (click)="menuOpen.set(true)" aria-label="Open menu"><app-icon name="menu" /></button>
            <app-brand-logo class="topbar-brand" [showText]="false" [size]="28" />
            <span class="title">{{ pageTitle() }}</span>
            @if (auth.user(); as u) {
              <span class="right row">
                <a class="icon-btn bell" [routerLink]="'/' + c.slug + '/notifications'" [attr.aria-label]="unread() + ' unread notifications'" title="Notifications">
                  <app-icon name="bell" [size]="20" />
                  @if (unread() > 0) { <span class="bell-count">{{ unread() > 99 ? '99+' : unread() }}</span> }
                </a>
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
  private notifications = inject(NotificationService);

  cfg = computed(() => this.auth.config());
  menuOpen = signal(false);
  collapsed = signal(localStorage.getItem(COLLAPSED_KEY) === '1');
  unread = signal(0);
  private url = signal(this.router.url);

  pageTitle = computed(() => {
    const c = this.cfg();
    if (!c) return '';
    const active = c.nav.find((n) => this.isActive(n));
    const u = this.path();
    if (u.endsWith('/notifications')) return 'Notifications';
    if (u.includes('/sprints/')) return 'Sprint';
    if (u.includes('/tasks/')) return u.endsWith('/new') ? 'New Task' : 'Task';
    if (u.includes('/issues/')) return u.endsWith('/new') ? 'Report Issue' : 'Issue';
    if (active) return active.label;
    if (u.endsWith('/projects/new')) return 'Create Project';
    if (u.endsWith('/edit')) return 'Edit Project';
    return 'Project Details';
  });

  constructor() {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe((e) => {
        this.url.set(e.urlAfterRedirects);
        this.refreshUnread();
      });
    this.refreshUnread();
    interval(30000).pipe(takeUntilDestroyed()).subscribe(() => this.refreshUnread());
  }

  roleLabel(role: keyof typeof ROLE_LABELS): string {
    return ROLE_LABELS[role];
  }

  toggleCollapsed(): void {
    const next = !this.collapsed();
    this.collapsed.set(next);
    localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0');
  }

  private refreshUnread(): void {
    this.notifications.unreadCount().subscribe({ next: (r) => this.unread.set(r.unread), error: () => undefined });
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
    if (c.nav.some((n) => `/${c.slug}/${n.path}` === u)) return false;   // another menu entry owns this exact page
    return SECTION_ROOTS.includes(item.path) && u.startsWith(full + '/');
  }
}
