import { Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FinanceApi } from '../core/api';
import { LoadError } from '../ui/load-error';

@Component({
  imports: [LoadError],
  templateUrl: './categories.html',
  styles: `
    .list-item {
      padding-block: 20px;
      gap: 16px;
      cursor: default;
    }
    .dot {
      width: 20px;
      height: 20px;
    }
    .muted {
      margin: 8px 0 4px;
    }
  `,
})
export class Categories {
  private readonly api = inject(FinanceApi);
  protected readonly categories = rxResource({
    stream: () => this.api.categories(),
  });
}
