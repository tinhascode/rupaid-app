import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { LucideChevronRight } from '@lucide/angular';
import { FinanceApi } from '../core/api';
import { money, Month } from '../core/format';
import { Expense, expenseTypes } from '../core/models';
import { CategoryMark } from '../ui/category-mark';
import { LoadError } from '../ui/load-error';
import { MonthPicker } from '../ui/month-picker';
import { ExpenseEditor } from './expense-editor';

@Component({
  imports: [ExpenseEditor, MonthPicker, CategoryMark, LoadError, LucideChevronRight],
  template: `
    <div class="stack">
      <div class="row between">
        <h1>Gastos</h1>
        <app-month-picker />
      </div>
      <section class="card">
        <div class="row between">
          <h2>Extrato</h2>
          @if (categories.error()) {
            <app-load-error [error]="categories.error()" (retry)="categories.reload()" />
          } @else {
            <select
              aria-label="Filtrar por categoria"
              #filter
              [value]="categoryId()"
              (change)="categoryId.set(filter.value)"
            >
              <option value="">Todas as categorias</option>
              @for (category of categories.value(); track category.id) {
                <option [value]="category.id">{{ category.name }}</option>
              }
            </select>
          }
        </div>
        @if (expenses.error()) {
          <app-load-error [error]="expenses.error()" (retry)="expenses.reload()" />
        } @else if (expenses.value(); as items) {
          @for (item of items; track item.id) {
            @let category = item.category ?? lookup().get(item.categoryId);
            @let method = item.paymentMethod ?? methods().get(item.paymentMethodId);
            <button class="list-item" (click)="selected.set(item)">
              <app-category-mark [name]="category?.name ?? ''" [color]="category?.color" />
              <span class="grow">
                <strong>{{ item.description }}</strong>
                <small
                  >{{ item.date.slice(8) }}/{{ item.date.slice(5, 7) }} ·
                  {{ category?.name ?? 'Categoria' }}</small
                >
                <small>{{ method?.name ?? 'Pagamento' }} · {{ types[item.type] }}</small>
              </span>
              <span class="amount">{{ money(item.amountCents) }}</span>
              <svg lucideChevronRight />
            </button>
          } @empty {
            <p class="empty">Nenhum gasto encontrado para este período e filtro.</p>
          }
          @if (items.length === 100) {
            <p class="muted">
              Mostrando os 100 gastos mais recentes deste filtro. Consulte o resumo para ver os
              totais do mês.
            </p>
          }
        } @else {
          <p class="empty" role="status">Carregando gastos…</p>
        }
      </section>
    </div>
    @if (selected(); as item) {
      <app-expense-editor [original]="item" (closed)="selected.set(null)" />
    }
  `,
  styles: `
    select {
      font-size: 0.86rem;
      max-width: 100%;
      min-height: 44px;
    }
    .row {
      margin-bottom: 12px;
    }
    .muted {
      margin-top: 14px;
    }
    @media (min-width: 580px) {
      select {
        width: 255px;
      }
    }
  `,
})
export class Expenses {
  private readonly api = inject(FinanceApi);
  private readonly month = inject(Month);
  protected readonly money = money;
  protected readonly types = expenseTypes;
  protected readonly categoryId = signal('');
  protected readonly selected = signal<Expense | null>(null);
  protected readonly categories = rxResource({ stream: () => this.api.categories() });
  private readonly paymentMethods = rxResource({ stream: () => this.api.paymentMethods() });
  protected readonly lookup = computed(
    () =>
      new Map(
        this.categories.hasValue() ? this.categories.value().map((item) => [item.id, item]) : [],
      ),
  );
  protected readonly methods = computed(
    () =>
      new Map(
        this.paymentMethods.hasValue()
          ? this.paymentMethods.value().map((item) => [item.id, item])
          : [],
      ),
  );
  protected readonly expenses = rxResource({
    params: () => ({
      month: this.month.value(),
      id: this.categoryId(),
      revision: this.api.version(),
    }),
    stream: ({ params }) => this.api.expenses(params.month, params.id),
  });
}
