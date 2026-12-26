import { Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FinanceApi } from '../core/api';
import { CategoryMark } from '../ui/category-mark';
import { LoadError } from '../ui/load-error';

@Component({
  imports: [CategoryMark, LoadError],
  templateUrl: './categories.html',
  styles: `
    .muted {
      margin: 8px 0 4px;
    }
    .catalog {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(108px, 1fr));
      gap: 12px;
      margin-top: 16px;
    }
    .tile {
      display: grid;
      justify-items: center;
      gap: 10px;
      padding: 16px 8px;
      border-radius: 16px;
      background: var(--fundo);
      text-align: center;
    }
    .tile strong {
      font-size: 0.82rem;
    }
  `,
})
export class Categories {
  private readonly api = inject(FinanceApi);
  protected readonly categories = rxResource({
    stream: () => this.api.categories(),
  });
}
