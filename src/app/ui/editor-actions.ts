import { Component, input, output, signal } from '@angular/core';
import { LucideTrash2 } from '@lucide/angular';
import { Submission } from '../core/submission';

@Component({
  selector: 'app-editor-actions',
  imports: [LucideTrash2],
  template: `
    @if (request().error()) {
      <div role="alert" class="error">{{ request().error() }}</div>
    }
    @if (confirming()) {
      <p role="alert">{{ confirmText() }}</p>
      <div class="actions">
        <button
          type="button"
          class="btn secondary"
          [disabled]="request().busy()"
          (click)="confirm(false)"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="btn danger"
          [disabled]="request().busy()"
          (click)="remove.emit()"
        >
          Confirmar
        </button>
      </div>
    } @else {
      <div class="actions">
        @if (canDelete()) {
          <button
            type="button"
            class="icon"
            aria-label="Excluir"
            [disabled]="request().busy()"
            (click)="confirm(true)"
          >
            <svg lucideTrash2 />
          </button>
        }
        <button class="btn" type="submit" [disabled]="request().busy()">{{ label() }}</button>
      </div>
    }
  `,
  styles: `
    .icon {
      color: var(--alerta);
      margin-right: auto;
    }
    p,
    .error {
      margin-bottom: 12px;
    }
  `,
})
export class EditorActions {
  readonly request = input.required<Submission>();
  readonly label = input.required<string>();
  readonly canDelete = input(false);
  readonly confirmText = input('Confirmar exclusão? Essa ação não pode ser desfeita.');
  readonly remove = output();
  protected readonly confirming = signal(false);

  protected confirm(value: boolean) {
    this.request().error.set('');
    this.confirming.set(value);
  }
}
