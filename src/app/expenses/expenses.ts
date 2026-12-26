import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { LucideChevronRight } from '@lucide/angular';
import { FinanceApi } from '../core/api';
import { money, Month } from '../core/format';
import { Expense, expenseRecurrences, expenseTypes } from '../core/models';
import { CategoryMark } from '../ui/category-mark';
import { LoadError } from '../ui/load-error';
import { MonthPicker } from '../ui/month-picker';
import { SelectField, SelectOption } from '../ui/select';
import { ExpenseEditor } from './expense-editor';

@Component({
  imports: [ExpenseEditor, MonthPicker, CategoryMark, LoadError, LucideChevronRight, SelectField],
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
            <app-select
              ariaLabel="Filtrar por categoria"
              [compact]="true"
              [value]="categoryId()"
              [options]="categoryOptions()"
              (valueChange)="categoryId.set($event)"
            />
          }
        </div>
        @if (expenses.error()) {
          <app-load-error [error]="expenses.error()" (retry)="expenses.reload()" />
        } @else if (expenses.value(); as items) {
          @for (item of items; track item.id) {
            @let category = item.category ?? lookup().get(item.categoryId);
            @let method = item.paymentMethod ?? methods().get(item.paymentMethodId);
            @let day = item.occurrenceDate ?? item.date;
            <button class="list-item" (click)="selected.set(item)">
              <app-category-mark [name]="category?.name ?? ''" [color]="category?.color" />
              <span class="grow">
                <strong>{{ item.description }}</strong>
                <small
                  >{{ day.slice(8) }}/{{ day.slice(5, 7) }} ·
                  {{ category?.name ?? 'Categoria' }}</small
                >
                <small
                  >{{ method?.name ?? 'Pagamento' }} · {{ types[item.type]
                  }}{{
                    item.recurrence && item.recurrence !== 'NONE'
                      ? ' · ' + recurrences[item.recurrence]
                      : ''
                  }}{{ item.cancelledAt ? ' · Cancelada' : '' }}</small
                >
                @if (item.recurrence === 'YEARLY') {
                  <small>Rateio de {{ money(item.amountCents) }} no ano</small>
                }
              </span>
              <span class="amount">{{ money(item.monthAmountCents ?? item.amountCents) }}</span>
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
    .row {
      margin-bottom: 12px;
      align-items: stretch;
    }
    app-select {
      width: 100%;
    }
    @media (min-width: 560px) {
      .row {
        align-items: center;
      }
      app-select {
        width: min(100%, 255px);
      }
    }
    .muted {
      margin-top: 14px;
    }
  `,
})
export class Expenses {
  private readonly api = inject(FinanceApi);
  private readonly month = inject(Month);
  protected readonly money = money;
  protected readonly types = expenseTypes;
  protected readonly recurrences = expenseRecurrences;
  protected readonly categoryId = signal('');
  protected readonly selected = signal<Expense | null>(null);
  protected readonly categories = rxResource({ stream: () => this.api.categories() });
  private readonly paymentMethods = rxResource({ stream: () => this.api.paymentMethods() });
  protected readonly categoryOptions = computed<SelectOption[]>(() => [
    { value: '', label: 'Todas as categorias' },
    ...(this.categories.hasValue() ? this.categories.value() : []).map((category) => ({
      value: category.id,
      label: category.name,
    })),
  ]);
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
