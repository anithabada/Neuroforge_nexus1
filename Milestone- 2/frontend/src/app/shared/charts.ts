import { Component, computed, input } from '@angular/core';

export interface ChartSegment { label: string; value: number; cls: string; }
export interface BarItem { label: string; value: number; target?: number; }
export interface LineSeries { name: string; cls: string; values: (number | null)[]; }

/** Circular progress. All charts are plain SVG fed by real backend numbers; hover a shape for its tooltip. */
@Component({
  selector: 'app-progress-ring',
  standalone: true,
  template: `
    <svg viewBox="0 0 120 120" class="chart ring" role="img" [attr.aria-label]="label() + ': ' + clamped() + ' percent'">
      <defs>
        <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#C084FC" />
          <stop offset="100%" stop-color="#7C3AED" />
        </linearGradient>
      </defs>
      <circle class="ring-track" cx="60" cy="60" r="50" />
      <circle class="ring-value" cx="60" cy="60" r="50" transform="rotate(-90 60 60)" [attr.stroke-dasharray]="dash()">
        <title>{{ label() }}: {{ clamped() }}%</title>
      </circle>
      <text x="60" y="64" text-anchor="middle" class="ring-num">{{ clamped() }}%</text>
      <text x="60" y="82" text-anchor="middle" class="ring-label">{{ label() }}</text>
    </svg>
  `,
})
export class ProgressRingComponent {
  value = input.required<number>();
  label = input('Complete');
  clamped = computed(() => Math.max(0, Math.min(100, Math.round(this.value()))));
  dash = computed(() => {
    const c = 2 * Math.PI * 50;
    return `${((c * this.clamped()) / 100).toFixed(2)} ${c.toFixed(2)}`;
  });
}

@Component({
  selector: 'app-donut-chart',
  standalone: true,
  template: `
    <div class="donut-wrap">
      <svg viewBox="0 0 120 120" class="chart donut" role="img" aria-label="Distribution chart">
        <circle class="ring-track" cx="60" cy="60" r="44" />
        @for (a of arcs(); track a.label) {
          <circle [class]="'donut-seg ' + a.cls" cx="60" cy="60" r="44" transform="rotate(-90 60 60)"
                  [attr.stroke-dasharray]="a.dash" [attr.stroke-dashoffset]="a.offset">
            <title>{{ a.label }}: {{ a.value }}</title>
          </circle>
        }
        <text x="60" y="62" text-anchor="middle" class="ring-num">{{ total() }}</text>
        <text x="60" y="78" text-anchor="middle" class="ring-label">{{ centerLabel() }}</text>
      </svg>
      <ul class="legend">
        @for (s of segments(); track s.label) {
          <li><span [class]="'dot ' + s.cls"></span>{{ s.label }} <b>{{ s.value }}</b></li>
        }
      </ul>
    </div>
  `,
})
export class DonutChartComponent {
  segments = input.required<ChartSegment[]>();
  centerLabel = input('Total');
  total = computed(() => this.segments().reduce((sum, s) => sum + s.value, 0));
  arcs = computed(() => {
    const c = 2 * Math.PI * 44;
    const total = this.total();
    let used = 0;
    return this.segments().map((s) => {
      const len = total === 0 ? 0 : (s.value / total) * c;
      const arc = { label: s.label, value: s.value, cls: s.cls, dash: `${len.toFixed(2)} ${(c - len).toFixed(2)}`, offset: (-used).toFixed(2) };
      used += len;
      return arc;
    });
  });
}

@Component({
  selector: 'app-bar-chart',
  standalone: true,
  template: `
    @if (items().length === 0) {
      <p class="muted small">Nothing to chart yet.</p>
    } @else {
      <svg [attr.viewBox]="'0 0 ' + width() + ' 190'" class="chart bars" role="img" aria-label="Bar chart">
        <defs>
          <linearGradient id="bar-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#C084FC" />
            <stop offset="100%" stop-color="#7C3AED" />
          </linearGradient>
        </defs>
        <line class="axis" x1="28" y1="150" [attr.x2]="width() - 8" y2="150" />
        @for (b of bars(); track b.label) {
          @if (b.targetH > 0) {
            <rect class="bar-target" [attr.x]="b.x" [attr.y]="150 - b.targetH" [attr.width]="b.w" [attr.height]="b.targetH" rx="4">
              <title>{{ b.label }}: {{ b.target }} committed</title>
            </rect>
          }
          <rect class="bar-value" [attr.x]="b.x" [attr.y]="150 - b.h" [attr.width]="b.w" [attr.height]="b.h" rx="4">
            <title>{{ b.label }}: {{ b.value }} completed</title>
          </rect>
          <text class="axis-label" [attr.x]="b.x + b.w / 2" y="168" text-anchor="middle">{{ b.short }}</text>
          <text class="axis-num" [attr.x]="b.x + b.w / 2" [attr.y]="146 - Math.max(b.h, b.targetH)" text-anchor="middle">{{ b.value }}</text>
        }
      </svg>
    }
  `,
})
export class BarChartComponent {
  protected readonly Math = Math;
  items = input.required<BarItem[]>();
  width = computed(() => Math.max(320, 40 + this.items().length * 64));
  bars = computed(() => {
    const items = this.items();
    const max = Math.max(1, ...items.map((i) => Math.max(i.value, i.target ?? 0)));
    const slot = (this.width() - 40) / Math.max(items.length, 1);
    const w = Math.min(36, slot * 0.6);
    return items.map((i, idx) => ({
      label: i.label,
      short: i.label.length > 10 ? i.label.slice(0, 9) + '…' : i.label,
      value: i.value,
      target: i.target ?? 0,
      x: 32 + idx * slot + (slot - w) / 2,
      w,
      h: (i.value / max) * 120,
      targetH: ((i.target ?? 0) / max) * 120,
    }));
  });
}

@Component({
  selector: 'app-line-chart',
  standalone: true,
  template: `
    @if (labels().length === 0) {
      <p class="muted small">Nothing to chart yet.</p>
    } @else {
      <svg viewBox="0 0 600 240" class="chart line" role="img" aria-label="Line chart">
        @for (g of grid(); track g.y) {
          <line class="grid-line" x1="40" [attr.y1]="g.y" x2="590" [attr.y2]="g.y" />
          <text class="axis-num" x="34" [attr.y]="g.y + 4" text-anchor="end">{{ g.label }}</text>
        }
        @for (s of lines(); track s.name) {
          <path [class]="'line-path ' + s.cls" [attr.d]="s.path" fill="none" />
          @for (p of s.points; track p.x) {
            <circle [class]="'line-dot ' + s.cls" [attr.cx]="p.x" [attr.cy]="p.y" r="3.5">
              <title>{{ s.name }} - {{ p.label }}: {{ p.value }}</title>
            </circle>
          }
        }
        <text class="axis-label" x="40" y="232" text-anchor="start">{{ first() }}</text>
        <text class="axis-label" x="590" y="232" text-anchor="end">{{ last() }}</text>
      </svg>
      <ul class="legend">
        @for (s of series(); track s.name) {
          <li><span [class]="'dot ' + s.cls"></span>{{ s.name }}</li>
        }
      </ul>
    }
  `,
})
export class LineChartComponent {
  labels = input.required<string[]>();
  series = input.required<LineSeries[]>();
  first = computed(() => this.labels()[0] ?? '');
  last = computed(() => this.labels()[this.labels().length - 1] ?? '');

  private max = computed(() => {
    const all = this.series().flatMap((s) => s.values.filter((v): v is number => v !== null));
    return Math.max(1, ...all);
  });
  grid = computed(() => {
    const m = this.max();
    return [0, 1, 2, 3, 4].map((i) => ({ y: 200 - i * 40, label: String(Math.round((m * i) / 4)) }));
  });
  lines = computed(() => {
    const n = this.labels().length;
    const m = this.max();
    const x = (i: number) => (n <= 1 ? 315 : 40 + (i * 550) / (n - 1));
    const y = (v: number) => 200 - (v / m) * 160;
    return this.series().map((s) => {
      let path = '';
      let pen = false;
      const points: { x: number; y: number; value: number; label: string }[] = [];
      s.values.forEach((v, i) => {
        if (v === null) {
          pen = false;
          return;
        }
        path += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
        pen = true;
        points.push({ x: x(i), y: y(v), value: v, label: this.labels()[i] ?? '' });
      });
      return { name: s.name, cls: s.cls, path: path.trim(), points };
    });
  });
}
