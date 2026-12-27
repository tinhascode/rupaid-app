import {
  Component,
  computed,
  effect,
  ElementRef,
  forwardRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { LucideCalendar, LucideLockKeyhole, LucideMail, LucideSearch } from '@lucide/angular';
import { formatCpf, formatPhone } from '../core/format';
import { Calendar } from './calendar';

@Component({
  selector: 'app-input',
  imports: [Calendar, LucideCalendar, LucideLockKeyhole, LucideMail, LucideSearch],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TextInput),
      multi: true,
    },
  ],
  template: `
    <div class="field">
      @if (label()) {
        <label [attr.for]="controlId()">{{ label() }}</label>
      }
      <span class="control" [class.invalid]="invalid()">
        @if (icon() === 'search') {
          <svg lucideSearch />
        } @else if (icon() === 'mail') {
          <svg lucideMail />
        } @else if (icon() === 'lock') {
          <svg lucideLockKeyhole />
        }
        <input
          [id]="controlId()"
          [attr.type]="type() === 'date' ? 'text' : type()"
          [attr.inputmode]="type() === 'date' || mask() ? 'numeric' : inputmode() || null"
          [attr.autocomplete]="autocomplete() || null"
          [attr.placeholder]="
            placeholder() ||
            (type() === 'date'
              ? 'dd/mm/aaaa'
              : mask() === 'cpf'
                ? '000.000.000-00'
                : mask() === 'phone'
                  ? '(00) 00000-0000'
                  : null)
          "
          [attr.maxlength]="
            type() === 'date'
              ? 10
              : mask() === 'cpf'
                ? 14
                : mask() === 'phone'
                  ? 16
                  : maxlength() || null
          "
          [attr.min]="min() || null"
          [attr.max]="max() || null"
          [required]="required()"
          [disabled]="disabled()"
          [value]="type() === 'date' ? typed() : value()"
          (input)="onInput($event)"
          (blur)="onTouched()"
        />
        @if (type() === 'date') {
          <button
            type="button"
            class="icon"
            [disabled]="disabled()"
            aria-label="Abrir calendário"
            [attr.aria-expanded]="calendarOpen()"
            (click)="toggleCalendar($event)"
          >
            <svg lucideCalendar />
          </button>
        }
        <ng-content />
      </span>
      @if (type() === 'date' && calendarOpen()) {
        <app-calendar
          [value]="isoDate()"
          [min]="min()"
          [max]="max()"
          [anchor]="anchor()"
          (valueChange)="pick($event)"
          (closed)="calendarOpen.set(false)"
        />
      }
      @if (hint()) {
        <small>{{ hint() }}</small>
      }
      @if (error()) {
        <span class="error">{{ error() }}</span>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .control {
      position: relative;
      display: flex;
      align-items: center;
      color: var(--suave);
    }
    .control > svg {
      position: absolute;
      left: 16px;
      pointer-events: none;
    }
    input {
      width: 100%;
      min-height: 50px;
      padding: 12px 14px;
      border: 1px solid var(--borda-campo);
      border-radius: 12px;
      background: var(--papel);
      color: var(--texto);
      font-size: 1rem;
      font-weight: 400;
    }
    .control:has(> svg) input {
      padding-left: 48px;
    }
    .control:has(.icon) input,
    :host:has([data-suffix]) input {
      padding-right: 52px;
    }
    input:focus {
      border-color: var(--destaque);
      outline: none;
      box-shadow: 0 0 0 3px #1f6f501c;
    }
    .invalid input {
      border-color: var(--alerta);
    }
    .icon {
      position: absolute;
      right: 4px;
    }
    ::ng-deep [data-suffix] {
      position: absolute;
      right: 4px;
    }
  `,
})
export class TextInput implements ControlValueAccessor {
  readonly label = input('');
  readonly hint = input('');
  readonly error = input('');
  readonly type = input('text');
  readonly placeholder = input('');
  readonly autocomplete = input('');
  readonly inputmode = input('');
  readonly maxlength = input<number | string>('');
  readonly min = input('');
  readonly max = input('');
  readonly required = input(false);
  readonly invalid = input(false);
  readonly icon = input<'search' | 'mail' | 'lock' | ''>('');
  readonly mask = input<'cpf' | 'phone' | ''>('');
  readonly fieldId = input('');
  protected readonly generatedId = `input-${Math.random().toString(36).slice(2, 8)}`;
  protected readonly controlId = computed(() => this.fieldId() || this.generatedId);
  readonly bound = input<string | undefined>(undefined, { alias: 'value' });
  readonly valueChange = output<string>();
  protected readonly value = signal('');
  protected readonly typed = signal('');
  protected readonly disabled = signal(false);
  protected readonly calendarOpen = signal(false);
  protected readonly isoDate = computed(() =>
    /^\d{4}-\d{2}-\d{2}$/.test(this.value()) ? this.value() : '',
  );
  private readonly host = inject(ElementRef<HTMLElement>);
  protected readonly anchor = computed(() =>
    this.calendarOpen()
      ? ((this.host.nativeElement as HTMLElement).querySelector('.control') as HTMLElement | null)
      : null,
  );

  constructor() {
    effect(() => {
      const bound = this.bound();
      if (bound !== undefined) this.apply(bound);
    });
  }
  private onChange: (value: string) => void = () => {};
  protected onTouched: () => void = () => {};

  writeValue(value: string | null) {
    this.apply(value ?? '');
  }
  registerOnChange(fn: (value: string) => void) {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }
  setDisabledState(disabled: boolean) {
    this.disabled.set(disabled);
  }

  protected onInput(event: Event) {
    const raw = (event.target as HTMLInputElement).value;
    const masked = this.masked(raw);
    const next = this.type() === 'date' ? maskBrDate(raw) : masked;
    if (this.type() === 'date' || this.mask()) (event.target as HTMLInputElement).value = next;
    if (this.type() === 'date') {
      this.typed.set(next);
      const stored = parseBrDate(next);
      this.value.set(stored);
      this.onChange(stored);
      if (stored || !next) this.valueChange.emit(stored);
      return;
    }
    this.value.set(next);
    this.onChange(next);
    this.valueChange.emit(next);
  }

  protected toggleCalendar(event: Event) {
    event.preventDefault();
    event.stopPropagation();
    if (this.disabled()) return;
    this.calendarOpen.update((open) => !open);
    this.onTouched();
  }

  protected pick(next: string) {
    this.apply(next);
    this.onChange(next);
    this.valueChange.emit(next);
    this.onTouched();
    this.calendarOpen.set(false);
  }

  private apply(value: string) {
    const next = this.type() === 'date' ? value : this.masked(value);
    this.value.set(next);
    this.typed.set(this.type() === 'date' ? formatBrDate(value) : next);
  }

  private masked(value: string) {
    if (this.mask() === 'cpf') return formatCpf(value);
    if (this.mask() === 'phone') return formatPhone(value);
    return value;
  }
}

export function formatBrDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value.slice(8)}/${value.slice(5, 7)}/${value.slice(0, 4)}`
    : value;
}

export function parseBrDate(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : '';
}

function maskBrDate(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}
