import { Component, inject, output } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { tap } from 'rxjs';
import { FinanceApi } from '../core/api';
import { cents, Month, monthLabel, positiveAmount, reais } from '../core/format';
import { SalaryHistoryItem } from '../core/models';
import { Submission } from '../core/submission';
import { TextInput } from '../ui/input';
import { LoadError } from '../ui/load-error';
import { Modal } from '../ui/modal';

@Component({
  selector: 'app-salary-editor',
  imports: [Modal, ReactiveFormsModule, LoadError, TextInput],
  template: `
    <app-modal heading="Salário" [busy]="save.busy()" (closed)="closed.emit()">
      @if (salary.error()) {
        <app-load-error [error]="salary.error()" (retry)="salary.reload()" />
      } @else if (salary.isLoading()) {
        <p role="status">Carregando salário…</p>
      } @else {
        <form class="stack" [formGroup]="form" (ngSubmit)="submit()">
          <p>{{ month.label() }}</p>
          <p class="muted">
            Vale a partir deste mês e nos seguintes, até uma nova atualização. Os meses anteriores
            permanecem com o salário que já estava vigente.
          </p>
          @if (salary.value(); as current) {
            @if (current.effectiveFrom !== month.value()) {
              <p class="muted">
                O valor atual começou em {{ monthLabel(current.effectiveFrom) }}. Salvar cria uma
                atualização a partir de {{ month.label() }}.
              </p>
            } @else {
              <p class="muted">Corrigir este mês atualiza o salário que já começou aqui.</p>
            }
          }
          <app-input
            label="Salário bruto (R$)"
            formControlName="gross"
            inputmode="decimal"
            placeholder="0,00"
            [required]="true"
          />
          <app-input
            label="Salário líquido (R$)"
            formControlName="net"
            inputmode="decimal"
            placeholder="0,00"
            [required]="true"
          />
          @if (form.touched && form.invalid) {
            <p class="error">
              {{
                form.hasError('netTooHigh')
                  ? 'O salário líquido não pode ultrapassar o bruto.'
                  : 'Informe valores positivos, como 3.500,00.'
              }}
            </p>
          }
          @if (save.error()) {
            <div role="alert" class="error">{{ save.error() }}</div>
          }
          <button class="btn" [disabled]="save.busy()">Salvar salário</button>
        </form>
        @if (history.error()) {
          <app-load-error [error]="history.error()" (retry)="history.reload()" />
        } @else if (history.value(); as items) {
          @if (items.length) {
            <section class="history">
              <h3>Histórico</h3>
              @for (item of items; track item.id) {
                <article>
                  <div class="row between">
                    <strong>{{ period(item) }}</strong>
                    @if (item.current) {
                      <small>Vigente</small>
                    }
                  </div>
                  <p class="muted">
                    Bruto {{ money(item.grossCents) }} · Líquido {{ money(item.netCents) }}
                  </p>
                </article>
              }
            </section>
          }
        }
      }
    </app-modal>
  `,
  styles: `
    .history {
      display: grid;
      gap: 12px;
      margin-top: 8px;
      padding-top: 16px;
      border-top: 1px solid var(--linha);
    }
    .history article {
      display: grid;
      gap: 4px;
    }
  `,
})
export class SalaryEditor {
  readonly closed = output();
  private readonly api = inject(FinanceApi);
  protected readonly month = inject(Month);
  protected readonly monthLabel = monthLabel;
  protected readonly save = new Submission();
  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      gross: ['', positiveAmount],
      net: ['', positiveAmount],
    },
    {
      validators: (group) =>
        cents(group.value.net) > cents(group.value.gross) ? { netTooHigh: true } : null,
    },
  );
  protected readonly salary = rxResource({
    stream: () =>
      this.api.salary(this.month.value()).pipe(
        tap((salary) => {
          this.form.reset({ gross: reais(salary?.grossCents), net: reais(salary?.netCents) });
        }),
      ),
  });
  protected readonly history = rxResource({ stream: () => this.api.salaries() });

  protected money(cents: number) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
  }

  protected period(item: SalaryHistoryItem) {
    if (item.current || !item.effectiveUntil) return monthLabel(item.effectiveFrom);
    if (item.effectiveUntil === item.effectiveFrom) return monthLabel(item.effectiveFrom);
    return `${monthLabel(item.effectiveFrom)} a ${monthLabel(item.effectiveUntil)}`;
  }

  protected submit() {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { gross, net } = this.form.getRawValue();
    this.save.run(
      this.api.saveSalary(this.month.value(), {
        grossCents: cents(gross),
        netCents: cents(net),
      }),
      () => this.closed.emit(),
    );
  }
}
