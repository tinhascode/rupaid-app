import {
  Component,
  computed,
  effect,
  ElementRef,
  HostListener,
  inject,
  input,
  OnDestroy,
  output,
  signal,
} from '@angular/core';
import { LucideChevronLeft, LucideChevronRight } from '@lucide/angular';
import { today } from '../core/format';

const weekdays = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

@Component({
  selector: 'app-calendar',
  imports: [LucideChevronLeft, LucideChevronRight],
  template: `
    <button type="button" class="scrim" aria-label="Fechar calendário" (click)="closed.emit()"></button>
    <div class="panel" role="dialog" aria-label="Calendário" (click)="$event.stopPropagation()">
      <div class="head">
        <button type="button" class="icon" aria-label="Mês anterior" (click)="shift(-1)">
          <svg lucideChevronLeft />
        </button>
        <strong>{{ monthLabel() }}</strong>
        <button type="button" class="icon" aria-label="Próximo mês" (click)="shift(1)">
          <svg lucideChevronRight />
        </button>
      </div>
      <div class="week" aria-hidden="true">
        @for (day of weekdays; track $index) {
          <span>{{ day }}</span>
        }
      </div>
      <div class="grid" role="grid" [attr.aria-label]="monthLabel()">
        @for (cell of cells(); track cell.key) {
          <button
            type="button"
            role="gridcell"
            [class.muted]="!cell.current"
            [class.today]="cell.iso === todayIso"
            [class.selected]="cell.iso === value()"
            [disabled]="cell.disabled"
            [attr.aria-selected]="cell.iso === value()"
            [attr.aria-label]="cell.label"
            (click)="choose(cell.iso)"
          >
            {{ cell.day }}
          </button>
        }
      </div>
      <button type="button" class="link today-btn" [disabled]="todayDisabled()" (click)="choose(todayIso)">
        Hoje
      </button>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .scrim {
      position: fixed;
      inset: 0;
      z-index: 44;
      background: #051f19a6;
    }
    .panel {
      position: fixed;
      z-index: 45;
      left: 0;
      right: 0;
      bottom: 0;
      width: 100%;
      max-height: min(92dvh, 560px);
      overflow: auto;
      padding: 16px 16px calc(16px + env(safe-area-inset-bottom));
      background: var(--papel);
      border: 1px solid var(--borda-card);
      border-bottom: 0;
      border-radius: 24px 24px 0 0;
      box-shadow: 0 -8px 28px #0f2e2414;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
    }
    .head strong {
      font-size: 0.92rem;
      letter-spacing: -0.03em;
    }
    .week,
    .grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 4px;
    }
    .week {
      margin-bottom: 6px;
      color: var(--suave);
      font-size: 0.72rem;
      font-weight: 650;
      text-align: center;
    }
    .grid button {
      min-width: 44px;
      min-height: 44px;
      border-radius: 12px;
      font-size: 0.92rem;
      font-weight: 600;
      color: var(--texto);
    }
    .grid button.muted {
      color: var(--suave);
      font-weight: 500;
    }
    .grid button.today {
      box-shadow: inset 0 0 0 1px var(--destaque);
    }
    .grid button.selected {
      background: var(--folha);
      color: white;
      box-shadow: none;
    }
    .today-btn {
      width: 100%;
      margin-top: 8px;
    }
    @media (hover: hover) {
      .grid button:hover:not(:disabled):not(.selected) {
        background: var(--menta);
      }
    }
    @media (min-width: 560px) {
      .scrim {
        display: none;
      }
      .panel {
        left: auto;
        right: auto;
        bottom: auto;
        width: min(320px, calc(100vw - 24px));
        max-height: none;
        overflow: visible;
        padding: 12px;
        border-bottom: 1px solid var(--borda-card);
        border-radius: 18px;
        box-shadow: 0 12px 28px #0f2e2414;
      }
    }
  `,
})
export class Calendar implements OnDestroy {
  readonly value = input('');
  readonly min = input('');
  readonly max = input('');
  readonly anchor = input<HTMLElement | null>(null);
  readonly valueChange = output<string>();
  readonly closed = output();
  protected readonly weekdays = weekdays;
  protected readonly todayIso = today();
  protected readonly cursor = signal(monthStart(this.value() || this.todayIso));
  protected readonly monthLabel = computed(() => {
    const label = new Date(`${this.cursor()}T12:00:00Z`).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    return label[0].toUpperCase() + label.slice(1);
  });
  protected readonly cells = computed(() => buildMonth(this.cursor(), this.min(), this.max()));
  protected readonly todayDisabled = computed(() => outOfRange(this.todayIso, this.min(), this.max()));
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly reposition = () => this.place();

  constructor() {
    effect(() => {
      this.cursor.set(monthStart(this.value() || this.todayIso));
    });
    effect(() => {
      this.anchor();
      queueMicrotask(() => this.place());
    });
    if (typeof document !== 'undefined') {
      document.addEventListener('scroll', this.reposition, true);
      window.addEventListener('resize', this.reposition);
    }
  }

  ngOnDestroy() {
    if (typeof document === 'undefined') return;
    document.removeEventListener('scroll', this.reposition, true);
    window.removeEventListener('resize', this.reposition);
  }

  @HostListener('document:click', ['$event'])
  protected closeOutside(event: MouseEvent) {
    const target = event.target as Node;
    const anchor = this.anchor();
    if ((this.host.nativeElement as HTMLElement).contains(target) || anchor?.contains(target)) return;
    this.closed.emit();
  }

  @HostListener('document:keydown.escape')
  protected closeOnEscape() {
    this.closed.emit();
  }

  protected shift(delta: number) {
    const date = new Date(`${this.cursor()}T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + delta);
    this.cursor.set(date.toISOString().slice(0, 10));
  }

  protected choose(iso: string) {
    if (!iso || outOfRange(iso, this.min(), this.max())) return;
    this.valueChange.emit(iso);
    this.closed.emit();
  }

  private place() {
    const panel = (this.host.nativeElement as HTMLElement).querySelector('.panel') as HTMLElement | null;
    const anchor = this.anchor();
    if (!panel || !anchor || typeof window === 'undefined') return;
    if (window.innerWidth < 560) {
      panel.style.width = '';
      panel.style.left = '';
      panel.style.top = '';
      panel.style.bottom = '';
      return;
    }
    const box = anchor.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 24);
    const height = panel.offsetHeight || 340;
    const gap = 6;
    const pad = 12;
    const below = window.innerHeight - box.bottom - pad;
    const openUp = below < height && box.top > below;
    const left = Math.max(pad, Math.min(box.right - width, window.innerWidth - width - pad));
    panel.style.width = `${width}px`;
    panel.style.left = `${left}px`;
    if (openUp) {
      panel.style.top = 'auto';
      panel.style.bottom = `${window.innerHeight - box.top + gap}px`;
    } else {
      panel.style.bottom = 'auto';
      panel.style.top = `${box.bottom + gap}px`;
    }
  }
}

export function monthStart(value: string) {
  return /^\d{4}-\d{2}/.test(value) ? `${value.slice(0, 7)}-01` : `${today().slice(0, 7)}-01`;
}

export function outOfRange(iso: string, min: string, max: string) {
  return (!!min && iso < min) || (!!max && iso > max);
}

export function buildMonth(start: string, min: string, max: string) {
  const first = new Date(`${start}T00:00:00Z`);
  const year = first.getUTCFullYear();
  const month = first.getUTCMonth();
  const offset = first.getUTCDay();
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const prevDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: 42 }, (_, index) => {
    const dayNumber = index - offset + 1;
    const current = dayNumber >= 1 && dayNumber <= days;
    const date = new Date(Date.UTC(year, month, dayNumber));
    const iso = date.toISOString().slice(0, 10);
    const day = current ? dayNumber : dayNumber < 1 ? prevDays + dayNumber : dayNumber - days;
    return {
      key: `${iso}-${index}`,
      iso,
      day,
      current,
      disabled: outOfRange(iso, min, max),
      label: date.toLocaleDateString('pt-BR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }),
    };
  });
}
