import {
  Component,
  ElementRef,
  input,
  output,
  viewChild,
  AfterViewInit,
  OnDestroy,
} from '@angular/core';
import { LucideX } from '@lucide/angular';

@Component({
  selector: 'app-modal',
  imports: [LucideX],
  template: `
    <dialog
      #dialogElement
      [class.wide]="wide()"
      aria-labelledby="modal-title"
      (cancel)="$event.preventDefault(); close()"
    >
      <div class="row between">
        <h2 id="modal-title">{{ heading() }}</h2>
        <button
          type="button"
          class="icon"
          [disabled]="busy()"
          aria-label="Fechar"
          (click)="close()"
        >
          <svg lucideX />
        </button>
      </div>
      <ng-content />
    </dialog>
  `,
  styles: `
    dialog {
      color: inherit;
      background: var(--papel);
      margin: auto auto 0;
      padding: 18px 22px calc(24px + env(safe-area-inset-bottom));
      width: 100%;
      max-width: 520px;
      max-height: 92dvh;
      overflow: auto;
      border: none;
      border-radius: 24px 24px 0 0;
      overscroll-behavior: contain;
      animation: enter 0.18s ease-out;
    }
    dialog.wide {
      max-width: 640px;
    }
    dialog::backdrop {
      background: #051f19a6;
    }
    .row {
      margin-bottom: 16px;
    }
    @media (min-width: 560px) {
      dialog {
        margin: auto;
        border-radius: 24px;
        padding: 24px 30px 30px;
      }
    }
  `,
})
export class Modal implements AfterViewInit, OnDestroy {
  readonly heading = input.required<string>();
  readonly busy = input(false);
  readonly wide = input(false);
  readonly closed = output();
  private readonly element = viewChild.required<ElementRef<HTMLDialogElement>>('dialogElement');

  ngAfterViewInit() {
    this.element().nativeElement.showModal();
  }
  ngOnDestroy() {
    this.element().nativeElement.close();
  }
  protected close() {
    if (!this.busy()) this.closed.emit();
  }
}
