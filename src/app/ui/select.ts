import {
  Component,
  computed,
  effect,
  ElementRef,
  forwardRef,
  HostListener,
  inject,
  input,
  OnDestroy,
  output,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { LucideCheck, LucideChevronDown } from '@lucide/angular';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

@Component({
  selector: 'app-select',
  imports: [LucideCheck, LucideChevronDown],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SelectField),
      multi: true,
    },
  ],
  template: `
    <div class="field">
      @if (label()) {
        <span [id]="labelId">{{ label() }}</span>
      }
      <button
        type="button"
        class="trigger"
        [class.open]="open()"
        [class.invalid]="invalid()"
        [class.compact]="compact()"
        [disabled]="disabled()"
        [attr.aria-label]="ariaLabel() || null"
        [attr.aria-labelledby]="label() ? labelId : null"
        [attr.aria-expanded]="open()"
        aria-haspopup="listbox"
        (click)="toggle()"
        (keydown)="onKey($event)"
      >
        <span class="value" [class.placeholder]="!selected()">{{
          selected()?.label || placeholder()
        }}</span>
        <svg lucideChevronDown />
      </button>
      @if (open()) {
        <ul class="menu" role="listbox" [attr.aria-label]="ariaLabel() || label()">
          @for (option of options(); track option.value) {
            <li>
              <button
                type="button"
                role="option"
                [attr.data-value]="option.value"
                [attr.aria-selected]="option.value === value()"
                [disabled]="option.disabled"
                [class.active]="option.value === highlight()"
                (click)="choose(option)"
              >
                <span>{{ option.label }}</span>
                @if (option.value === value()) {
                  <svg lucideCheck />
                }
              </button>
            </li>
          }
        </ul>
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
      width: 100%;
      min-width: 0;
      position: relative;
    }
    .field,
    .trigger {
      min-width: 0;
    }
    .trigger {
      width: 100%;
      max-width: 100%;
      min-height: 50px;
      padding: 12px 14px;
      border: 1px solid var(--borda-campo);
      border-radius: 12px;
      background: var(--papel);
      color: var(--texto);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 1rem;
      font-weight: 400;
      text-align: left;
    }
    .trigger.compact {
      min-height: 44px;
      font-size: 0.86rem;
      font-weight: 550;
    }
    .trigger.open,
    .trigger:focus-visible {
      border-color: var(--destaque);
      box-shadow: 0 0 0 3px #1f6f501c;
      outline: none;
    }
    .trigger.open svg {
      rotate: 180deg;
    }
    .trigger.invalid {
      border-color: var(--alerta);
    }
    .value {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .placeholder {
      color: var(--suave);
    }
    .menu {
      position: fixed;
      z-index: 40;
      margin: 0;
      padding: 6px;
      list-style: none;
      background: var(--papel);
      border: 1px solid var(--borda-card);
      border-radius: 14px;
      box-shadow: 0 12px 28px #0f2e2414;
      max-height: min(240px, 50dvh);
      overflow: auto;
      overscroll-behavior: contain;
    }
    .menu button {
      width: 100%;
      min-width: 0;
      min-height: 42px;
      padding: 8px 10px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-weight: 500;
      text-align: left;
    }
    .menu button span {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .menu button.active,
    .menu button[aria-selected='true'] {
      background: var(--menta);
      color: var(--destaque);
    }
  `,
})
export class SelectField implements ControlValueAccessor, OnDestroy {
  readonly label = input('');
  readonly hint = input('');
  readonly error = input('');
  readonly placeholder = input('Selecione');
  readonly ariaLabel = input('');
  readonly options = input<SelectOption[]>([]);
  readonly compact = input(false);
  readonly invalid = input(false);
  readonly bound = input<string | undefined>(undefined, { alias: 'value' });
  readonly valueChange = output<string>();
  protected readonly value = signal('');
  protected readonly open = signal(false);
  protected readonly disabled = signal(false);
  protected readonly highlight = signal('');
  protected readonly selected = computed(() =>
    this.options().find((option) => option.value === this.value()),
  );
  protected readonly labelId = `select-${Math.random().toString(36).slice(2, 8)}`;
  private readonly host = inject(ElementRef<HTMLElement>);
  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};
  private readonly reposition = () => this.place();

  constructor() {
    effect(() => {
      const bound = this.bound();
      if (bound !== undefined) this.value.set(bound);
    });
    effect((onCleanup) => {
      if (!this.open()) return;
      queueMicrotask(() => this.place());
      this.bind();
      onCleanup(() => this.unbind());
    });
  }

  writeValue(value: string | null) {
    this.value.set(value ?? '');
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

  ngOnDestroy() {
    this.unbind();
  }

  @HostListener('document:click', ['$event'])
  protected closeOutside(event: MouseEvent) {
    if (!(this.host.nativeElement as HTMLElement).contains(event.target as Node)) this.open.set(false);
  }

  protected toggle() {
    if (this.disabled()) return;
    this.open.update((value) => !value);
    this.highlight.set(this.value());
    this.onTouched();
  }

  protected choose(option: SelectOption) {
    if (option.disabled) return;
    this.value.set(option.value);
    this.onChange(option.value);
    this.valueChange.emit(option.value);
    this.open.set(false);
    this.onTouched();
  }

  protected onKey(event: KeyboardEvent) {
    const enabled = this.options().filter((option) => !option.disabled);
    if (!enabled.length) return;
    const index = Math.max(
      0,
      enabled.findIndex((option) => option.value === (this.highlight() || this.value())),
    );
    if (event.key === 'Escape') {
      this.open.set(false);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.open.set(true);
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      const next = enabled[(index + delta + enabled.length) % enabled.length];
      this.highlight.set(next.value);
      return;
    }
    if ((event.key === 'Enter' || event.key === ' ') && this.open()) {
      event.preventDefault();
      const option = enabled.find((item) => item.value === this.highlight()) ?? enabled[index];
      this.choose(option);
    }
  }

  private bind() {
    if (typeof document === 'undefined') return;
    document.addEventListener('scroll', this.reposition, true);
    window.addEventListener('resize', this.reposition);
  }

  private unbind() {
    if (typeof document === 'undefined') return;
    document.removeEventListener('scroll', this.reposition, true);
    window.removeEventListener('resize', this.reposition);
  }

  private place() {
    const root = this.host.nativeElement as HTMLElement;
    const trigger = root.querySelector('.trigger') as HTMLElement | null;
    const menu = root.querySelector('.menu') as HTMLElement | null;
    if (!trigger || !menu || typeof window === 'undefined') return;
    const box = trigger.getBoundingClientRect();
    const gap = 6;
    const pad = 12;
    const below = window.innerHeight - box.bottom - pad;
    const above = box.top - pad;
    const needed = Math.min(menu.scrollHeight || 240, 240);
    const openUp = below < needed && above > below;
    const maxHeight = Math.max(120, Math.min(240, openUp ? above - gap : below - gap));
    menu.style.left = `${Math.max(pad, Math.min(box.left, window.innerWidth - box.width - pad))}px`;
    menu.style.width = `${box.width}px`;
    menu.style.maxHeight = `${maxHeight}px`;
    if (openUp) {
      menu.style.top = 'auto';
      menu.style.bottom = `${window.innerHeight - box.top + gap}px`;
    } else {
      menu.style.bottom = 'auto';
      menu.style.top = `${box.bottom + gap}px`;
    }
  }
}
