import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Project, Sprint, TASK_STATUSES, TASK_STATUS_LABELS, Task, TaskStatus, errorMessage } from '../core/models';
import { SprintService } from '../core/sprint.service';
import { TaskService } from '../core/task.service';
import { IconComponent } from '../shared/icon.component';
import { AvatarComponent, PriorityBadgeComponent, SprintStatusBadgeComponent, TaskTypeBadgeComponent } from '../shared/ui';

type Board = Record<TaskStatus, Task[]>;

/**
 * Kanban board with three columns (To Do / In Progress / Done), all data from the backend.
 * A card can be dragged (CDK) or moved with its "Move to" menu - but only if the server says canChangeStatus:
 * Admin and the owning Project Manager for any card, a Developer for cards assigned to them, nobody else.
 * Testers and DevOps Engineers get a read-only board. The server enforces the same rules on every move.
 */
@Component({
  selector: 'app-kanban',
  standalone: true,
  imports: [RouterLink, CdkDropListGroup, CdkDropList, CdkDrag, IconComponent, AvatarComponent, PriorityBadgeComponent, SprintStatusBadgeComponent, TaskTypeBadgeComponent],
  template: `
    <div class="page-head">
      <div><h1>Kanban Board</h1><p>{{ readOnly ? 'Read-only view of the sprint board.' : 'Drag a card to another column, or use its Move to menu.' }}</p></div>
      @if (sprint(); as s) { <a class="btn btn-ghost" [routerLink]="base + '/sprints/' + s.id"><app-icon name="calendar-days" [size]="16" /> Sprint details</a> }
    </div>

    @if (error()) { <div class="alert alert-error" role="alert">{{ error() }}</div> }
    @if (readOnly) { <div class="alert alert-info"><app-icon name="eye" [size]="14" /> Your role can view the board but cannot move cards.</div> }

    <div class="toolbar">
      <select aria-label="Project" (change)="onProject($any($event.target).value)">
        <option value="" [selected]="projectId() === null">Select a project</option>
        @for (p of projects(); track p.id) { <option [value]="p.id" [selected]="projectId() === p.id">{{ p.projectName }}</option> }
      </select>
      <select aria-label="Sprint" (change)="onSprint($any($event.target).value)">
        <option value="" [selected]="sprintId() === null">Select a sprint</option>
        @for (s of sprints(); track s.id) { <option [value]="s.id" [selected]="sprintId() === s.id">{{ s.name }}</option> }
      </select>
      @if (sprint(); as s) { <app-sprint-status [value]="s.status" /> }
      <span class="right muted small">{{ totalCards() }} tasks &middot; {{ totalPoints() }} story points</span>
    </div>

    @if (loadingBoard()) {
      <div class="board"><div class="column skeleton" style="height:260px"></div><div class="column skeleton" style="height:260px"></div><div class="column skeleton" style="height:260px"></div></div>
    } @else if (sprintId() === null) {
      <div class="card state"><h3>Choose a sprint</h3><p>Select a project and a sprint to see its board.</p></div>
    } @else {
      <div class="board" cdkDropListGroup>
        @for (col of columns; track col.status) {
          <section class="column" [attr.aria-label]="col.label">
            <header class="column-head">
              <span class="row" style="gap:8px"><span [class]="'dot seg-' + col.cls"></span><b>{{ col.label }}</b></span>
              <span class="muted small">{{ board()[col.status].length }} &middot; {{ pointsOf(col.status) }} pts</span>
            </header>
            <div class="drop-area" cdkDropList [cdkDropListData]="board()[col.status]" (cdkDropListDropped)="drop($event, col.status)">
              @for (t of board()[col.status]; track t.id) {
                <article class="task-card" cdkDrag [cdkDragData]="t" [cdkDragDisabled]="!t.canChangeStatus || busy()" [class.locked]="!t.canChangeStatus">
                  <div class="row" style="justify-content:space-between;gap:6px">
                    <app-task-type [value]="t.type" />
                    <span class="points" title="Story points">{{ t.storyPoints }}</span>
                  </div>
                  <a class="task-title" [routerLink]="base + '/tasks/' + t.id">{{ t.title }}</a>
                  @if (t.description) { <p class="task-desc">{{ t.description }}</p> }
                  <div class="row" style="justify-content:space-between">
                    <app-priority [value]="t.priority" />
                    @if (t.assignee; as a) {
                      <span class="row" style="gap:6px" [title]="a.fullName"><app-avatar [name]="a.fullName" [small]="true" /><span class="small">{{ a.fullName }}</span></span>
                    } @else {
                      <span class="muted small">Unassigned</span>
                    }
                  </div>
                  @if (t.canChangeStatus) {
                    <label class="move">
                      <span class="sr-only">Move {{ t.title }} to</span>
                      <select class="mini-select" (change)="move(t, $any($event.target).value)">
                        <option value="" selected>Move to...</option>
                        @for (c of columns; track c.status) {
                          @if (c.status !== t.status) { <option [value]="c.status">{{ c.label }}</option> }
                        }
                      </select>
                    </label>
                  }
                </article>
              }
              @if (board()[col.status].length === 0) { <p class="column-empty">No tasks</p> }
            </div>
          </section>
        }
      </div>
    }
  `,
})
export class KanbanComponent {
  private api = inject(ApiService);
  private sprintApi = inject(SprintService);
  private taskApi = inject(TaskService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);

  base = '/' + (this.auth.config()?.slug ?? '');
  readOnly = this.auth.user()?.role === 'ROLE_TESTER' || this.auth.user()?.role === 'ROLE_DEVOPS_ENGINEER';
  columns = TASK_STATUSES.map((s) => ({ status: s, label: TASK_STATUS_LABELS[s], cls: s === 'TODO' ? 'todo' : s === 'IN_PROGRESS' ? 'doing' : 'done' }));

  projects = signal<Project[]>([]);
  sprints = signal<Sprint[]>([]);
  projectId = signal<number | null>(null);
  sprintId = signal<number | null>(null);
  sprint = computed(() => this.sprints().find((s) => s.id === this.sprintId()) ?? null);
  board = signal<Board>({ TODO: [], IN_PROGRESS: [], DONE: [] });
  loadingBoard = signal(false);
  busy = signal(false);
  error = signal('');

  totalCards = computed(() => this.columns.reduce((n, c) => n + this.board()[c.status].length, 0));
  totalPoints = computed(() => this.columns.reduce((n, c) => n + this.pointsOf(c.status), 0));

  constructor() {
    const wanted = Number(this.route.snapshot.queryParamMap.get('sprintId')) || null;
    this.api.projects('', '', 0, 100).subscribe({
      next: (r) => {
        this.projects.set(r.content);
        if (wanted !== null) {
          this.sprintApi.get(wanted).subscribe({
            next: (s) => this.selectProject(s.projectId, s.id),
            error: (e) => this.error.set(errorMessage(e)),
          });
        } else if (r.content.length > 0) {
          this.selectProject(r.content[0].id, null);
        }
      },
      error: (e) => this.error.set(errorMessage(e)),
    });
  }

  pointsOf(status: TaskStatus): number {
    return this.board()[status].reduce((sum, t) => sum + t.storyPoints, 0);
  }

  onProject(v: string): void {
    if (v) this.selectProject(Number(v), null);
  }

  onSprint(v: string): void {
    if (!v) return;
    this.sprintId.set(Number(v));
    this.loadBoard();
  }

  private selectProject(projectId: number, sprintId: number | null): void {
    this.projectId.set(projectId);
    this.sprintId.set(null);
    this.board.set({ TODO: [], IN_PROGRESS: [], DONE: [] });
    this.sprintApi.forProject(projectId).subscribe({
      next: (list) => {
        this.sprints.set(list);
        const pick = sprintId ?? list.find((s) => s.status === 'ACTIVE')?.id ?? list[0]?.id ?? null;
        this.sprintId.set(pick);
        if (pick !== null) this.loadBoard();
      },
      error: (e) => this.error.set(errorMessage(e)),
    });
  }

  private loadBoard(): void {
    const id = this.sprintId();
    if (id === null) return;
    this.loadingBoard.set(true);
    this.sprintApi.tasks(id).subscribe({
      next: (tasks) => { this.board.set(this.group(tasks)); this.loadingBoard.set(false); },
      error: (e) => { this.error.set(errorMessage(e)); this.loadingBoard.set(false); },
    });
  }

  private group(tasks: Task[]): Board {
    const board: Board = { TODO: [], IN_PROGRESS: [], DONE: [] };
    for (const t of tasks) board[t.status].push(t);
    return board;
  }

  drop(event: CdkDragDrop<Task[]>, target: TaskStatus): void {
    if (event.previousContainer === event.container) return;      // order inside a column is not stored
    this.move(event.item.data as Task, target);
  }

  /** Moves a card: shows the move immediately, then asks the server. If the server refuses, the board is put back. */
  move(task: Task, targetValue: string): void {
    const target = targetValue as TaskStatus;
    if (!target || target === task.status || !task.canChangeStatus || this.busy()) return;
    const before = this.board();
    const after = this.group(this.flatten(before).map((t) => (t.id === task.id ? { ...t, status: target } : t)));
    this.board.set(after);
    this.busy.set(true);
    this.error.set('');
    this.taskApi.changeStatus(task.id, target, 'BOARD', task.version).subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.board.set(this.group(this.flatten(this.board()).map((t) => (t.id === updated.id ? updated : t))));
        this.refreshSprint();
      },
      error: (e) => {
        this.busy.set(false);
        this.board.set(before);
        this.error.set(errorMessage(e));
        this.loadBoard();
      },
    });
  }

  private flatten(board: Board): Task[] {
    return [...board.TODO, ...board.IN_PROGRESS, ...board.DONE];
  }

  private refreshSprint(): void {
    const projectId = this.projectId();
    if (projectId === null) return;
    this.sprintApi.forProject(projectId).subscribe({ next: (list) => this.sprints.set(list), error: () => undefined });
  }
}
