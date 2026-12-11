import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandLogoComponent } from '../shared/brand-logo.component';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, IconComponent, BrandLogoComponent],
  template: `
    <header class="land-nav">
      <div class="in">
        <a class="brand" routerLink="/" aria-label="NeuroForge Nexus home"><app-brand-logo /></a>
        <nav aria-label="Sections">
          <a routerLink="/" fragment="home">Home</a>
          <a routerLink="/" fragment="features">Features</a>
          <a routerLink="/" fragment="about">About</a>
          <a routerLink="/" fragment="contact">Contact</a>
        </nav>
        <div class="actions">
          <a class="btn btn-ghost" routerLink="/login">Log in</a>
          <a class="btn" routerLink="/register">Register</a>
        </div>
      </div>
    </header>

    <section class="section hero" id="home">
      <div>
        <h1>Manage Your Entire Software Lifecycle in One Workspace.</h1>
        <p class="lead">Plan, develop, test, release and monitor software projects through one connected enterprise platform.</p>
        <div class="row">
          <a class="btn btn-lg" routerLink="/register">Get Started</a>
          <a class="btn btn-lg btn-ghost" routerLink="/" fragment="features">Explore Platform</a>
        </div>
      </div>
      <div class="preview" aria-label="Sample dashboard preview">
        <div class="bar-top"><span>NeuroForge Nexus</span><span>Sample preview</span></div>
        <div class="body">
          <aside><span class="on">Overview</span><span>Projects</span><span>Team</span><span>Roles</span><span>Profile</span></aside>
          <main>
            <div class="mini"><div><b>12</b>Active projects</div><div><b>48</b>Team members</div><div><b>5</b>Roles</div></div>
            <div class="rows">
              <div><span>College Management System</span><span class="badge b-ACTIVE">Active</span></div>
              <div><span>E-Commerce Application</span><span class="badge b-PLANNING">Planning</span></div>
              <div><span>Hospital Management Platform</span><span class="badge b-COMPLETED">Completed</span></div>
            </div>
          </main>
        </div>
      </div>
    </section>

    <section class="section" id="features">
      <div class="section-title">
        <h2>Everything a software team needs, in the order they need it</h2>
        <p>Milestones 1 and 2 are live today. The rest of the lifecycle arrives milestone by milestone.</p>
      </div>
      <div class="grid cols-3">
        @for (f of features; track f.title) {
          <article class="card feature">
            <span class="ico"><app-icon [name]="f.icon" [size]="20" /></span>
            <h3>{{ f.title }} <span class="tag" [class.tag-live]="f.live" [class.tag-soon]="!f.live">{{ f.live ? 'Available' : f.when }}</span></h3>
            <p>{{ f.text }}</p>
          </article>
        }
      </div>
    </section>

    <section class="band">
      <div class="section">
        <div class="section-title"><h2>Five roles, five workspaces</h2><p class="on-dark">Each person sees what they need and can do only what their role allows.</p></div>
        <div class="grid cols-3">
          @for (r of roles; track r.name) {
            <article class="card">
              <h3>{{ r.name }}</h3>
              <p class="muted" style="margin-top:6px">{{ r.text }}</p>
            </article>
          }
        </div>
      </div>
    </section>

    <section class="section" id="about">
      <div class="grid cols-2" style="align-items:start;gap:40px">
        <div class="section-title" style="margin:0">
          <h2>Like a site manager for software</h2>
          <p>Building a house needs a plan, workers, assigned work, quality checks and a hand-over. Software is the same. NeuroForge Nexus replaces scattered spreadsheets, emails and chat messages with one place where requirements become sprints, code becomes releases and releases stay monitored.</p>
        </div>
        <div class="card">
          <h3 style="margin-bottom:10px">How the work flows</h3>
          <ol style="margin:0;padding-left:20px;line-height:1.9">
            <li>Requirements</li><li>Sprint planning</li><li>Development</li><li>CI/CD pipeline</li><li>Testing</li><li>Release</li><li>Deployment monitoring</li>
          </ol>
        </div>
      </div>
    </section>

    <section class="section" id="contact" style="padding-top:0">
      <div class="card" style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">
        <span class="stat"><span class="ico"><app-icon name="mail" [size]="20" /></span></span>
        <div><h3>Need an account or help?</h3><p class="muted">Ask your workspace Admin. For this local demo the Admin account is admin&#64;neuroforge.local.</p></div>
        <a class="btn right" href="mailto:admin@neuroforge.local">Email the Admin</a>
      </div>
    </section>

    <footer class="footer">NeuroForge Nexus &middot; Enterprise Software Lifecycle and DevOps Management System &middot; Batch 05 &middot; Milestone 2</footer>
  `,
})
export class LandingComponent {
  features = [
    { icon: 'lock', title: 'Secure sign-in and roles', text: 'Register, log in and get exactly the permissions your role allows, enforced on the server.', live: true, when: '' },
    { icon: 'folder', title: 'Project management', text: 'Create projects with priority, status, timeline and technology stack. Search and filter them.', live: true, when: '' },
    { icon: 'users', title: 'Team assignment', text: 'Add developers, testers and DevOps engineers to each project and see who is working on what.', live: true, when: '' },
    { icon: 'kanban', title: 'Sprints and Kanban board', text: 'Plan sprints, break work into tasks with story points and move them from To Do to In Progress to Done.', live: true, when: '' },
    { icon: 'code', title: 'Automatic build and test', text: 'Every code submission is built and checked automatically, and errors are reported.', live: false, when: 'Milestone 3' },
    { icon: 'alert-circle', title: 'Issue reporting and notifications', text: 'Report a problem to your whole project team and get notified through Kafka events.', live: true, when: '' },
    { icon: 'activity', title: 'Release and monitoring', text: 'Release the application and watch uptime, errors and performance.', live: false, when: 'Milestone 4' },
  ];
  roles = [
    { name: 'Admin', text: 'Manages users, roles and every project on the platform.' },
    { name: 'Project Manager', text: 'Creates projects, builds teams and tracks progress.' },
    { name: 'Developer', text: 'Sees assigned projects, their stack and their teammates.' },
    { name: 'Tester', text: 'Sees assigned projects and the requirements to test against.' },
    { name: 'DevOps Engineer', text: 'Sees assigned projects and the technology to build, ship and run.' },
  ];
}
