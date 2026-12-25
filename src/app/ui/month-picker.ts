import { Component, inject } from '@angular/core';
import { LucideChevronLeft, LucideChevronRight } from '@lucide/angular';
import { Month } from '../core/format';

@Component({
  selector: 'app-month-picker',
  imports: [LucideChevronLeft, LucideChevronRight],
  template: `
    <button class="icon" aria-label="Mês anterior" (click)="month.shift(-1)">
      <svg lucideChevronLeft />
    </button>
    <span aria-live="polite">{{ month.label() }}</span>
    <button class="icon" aria-label="Próximo mês" (click)="month.shift(1)">
      <svg lucideChevronRight />
    </button>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border: 1px solid var(--linha);
      background: var(--papel);
      border-radius: 14px;
      font-size: 0.85rem;
      font-weight: 600;
      width: 100%;
    }
    @media (min-width: 560px) {
      :host {
        width: 256px;
      }
    }
  `,
})
export class MonthPicker {
  protected readonly month = inject(Month);
}
