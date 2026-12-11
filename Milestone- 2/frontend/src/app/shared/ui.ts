import { Component, input, output } from '@angular/core';
import { Priority, ProjectStatus, SPRINT_STATUS_LABELS, SprintStatus, STATUS_LABELS, TASK_STATUS_LABELS, TASK_TYPE_LABELS, TaskStatus, TaskType, initials } from '../core/models';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-status',
  standalone: true,
  template: `<span [class]="'badge b-' + value()">{{ label() }}</span>`,
})
export class StatusBadgeComponent {
  value = input.required<ProjectStatus>();
  label = () => STATUS_LABELS[this.value()];
}

@Component({
  selector: 'app-priority',
  standalone: true,
  template: `<span [class]="'badge p-' + value()">{{ label() }}</span>`,
})
export class PriorityBadgeComponent {
  value = input.required<Priority>();
  label = () => this.value().charAt(0) + this.value().slice(1).toLowerCase();
}

@Component({
  selector: 'app-avatar',
  standalone: true,
  template: `<span class="avatar" [class.avatar-sm]="small()" aria-hidden="true">{{ text() }}</span>`,
})
export class AvatarComponent {
  name = input.required<string>();
  small = input(false);
  text = () => initials(this.name());
}

@Component({
  selector: 'app-pager',
  standalone: true,
  imports: [IconComponent],
  template: `
    @if (totalPages() > 1) {
      <nav class="pager" aria-label="Pagination">
        <button class="btn btn-ghost btn-sm" [disabled]="page() === 0" (click)="pageChange.emit(page() - 1)">
          <app-icon name="left" [size]="14" /> Previous
        </button>
        <span>Page {{ page() + 1 }} of {{ totalPages() }}</span>
        <button class="btn btn-ghost btn-sm" [disabled]="page() + 1 >= totalPages()" (click)="pageChange.emit(page() + 1)">
          Next <app-icon name="right" [size]="14" />
        </button>
      </nav>
    }
  `,
})
export class PagerComponent {
  page = input.required<number>();
  totalPages = input.required<number>();
  pageChange = output<number>();
}

@Component({
  selector: 'app-confirm',
  standalone: true,
  template: `
    <div class="modal-backdrop" (click)="cancelled.emit()">
      <div class="modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
        <h2>{{ title() }}</h2>
        <p class="muted">{{ message() }}</p>
        <div class="modal-actions">
          <button class="btn btn-ghost" (click)="cancelled.emit()" [disabled]="busy()">Cancel</button>
          <button class="btn btn-danger-solid" (click)="confirmed.emit()" [disabled]="busy()">
            {{ busy() ? 'Working...' : confirmLabel() }}
          </button>
        </div>
      </div>
    </div>
  `,
})
export class ConfirmComponent {
  title = input('Are you sure?');
  message = input.required<string>();
  confirmLabel = input('Delete');
  busy = input(false);
  confirmed = output<void>();
  cancelled = output<void>();
}

@Component({
  selector: 'app-sprint-status',
  standalone: true,
  template: `<span [class]="'badge s-' + value()">{{ label() }}</span>`,
})
export class SprintStatusBadgeComponent {
  value = input.required<SprintStatus>();
  label = () => SPRINT_STATUS_LABELS[this.value()];
}

@Component({
  selector: 'app-task-status',
  standalone: true,
  template: `<span [class]="'badge t-' + value()">{{ label() }}</span>`,
})
export class TaskStatusBadgeComponent {
  value = input.required<TaskStatus>();
  label = () => TASK_STATUS_LABELS[this.value()];
}

@Component({
  selector: 'app-task-type',
  standalone: true,
  template: `<span [class]="'badge y-' + value()">{{ label() }}</span>`,
})
export class TaskTypeBadgeComponent {
  value = input.required<TaskType>();
  label = () => TASK_TYPE_LABELS[this.value()];
}
