import { Component, input, output } from '@angular/core';
import { errorMessage } from '../core/api';

@Component({
  selector: 'app-load-error',
  template: `
    <div role="alert" class="error">{{ message(error()) }}</div>
    <button class="link" type="button" (click)="retry.emit()">Tentar novamente</button>
  `,
})
export class LoadError {
  readonly error = input.required<unknown>();
  readonly retry = output();
  protected readonly message = errorMessage;
}
