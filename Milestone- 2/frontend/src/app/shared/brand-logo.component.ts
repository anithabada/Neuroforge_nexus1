import { Component, input } from '@angular/core';

/** NeuroForge Nexus mark: a geometric N with a violet gradient and a soft neon glow, plus the two-line wordmark. */
@Component({
  selector: 'app-brand-logo',
  standalone: true,
  template: `
    <span class="brand-logo">
      <svg class="brand-mark" [attr.width]="size()" [attr.height]="size()" viewBox="0 0 40 40" aria-hidden="true">
        <defs>
          <linearGradient id="nx-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#C084FC" />
            <stop offset="100%" stop-color="#7C3AED" />
          </linearGradient>
          <filter id="nx-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="1.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <path d="M9 31V9l22 22V9" fill="none" stroke="url(#nx-grad)" stroke-width="4.6" stroke-linecap="round"
              stroke-linejoin="round" filter="url(#nx-glow)" />
      </svg>
      @if (showText()) {
        <span class="brand-text"><b>NEUROFORGE</b><i>NEXUS</i></span>
      }
    </span>
  `,
})
export class BrandLogoComponent {
  size = input(34);
  showText = input(true);
}
