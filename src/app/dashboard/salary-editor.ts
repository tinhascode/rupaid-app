import { Component, inject, output } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { tap } from 'rxjs';
import { FinanceApi } from '../core/api';
import { cents, Month, positiveAmount, reais } from '../core/format';
import { Submission } from '../core/submission';
import { LoadError } from '../ui/load-error';
import { Modal } from '../ui/modal';

@Component({
  selector: 'app-salary-editor',
  imports: [Modal, ReactiveFormsModule, LoadError],
  template: `
    <app-modal heading="Salário do mês" [busy]="save.busy()" (closed)="closed.emit()">
      @if (salary.error()) {
        <app-load-error [error]="salary.error()" (retry)="salary.reload()" />
      } @else if (salary.isLoading()) {
        <p role="status">Carregando salário…</p>
      } @else {
        <form class="stack" [formGroup]="form" (ngSubmit)="submit()">
          <p>{{ month.label() }}</p>
          <label class="field"
            >Salário bruto (R$)
            <input formControlName="gross" inputmode="decimal" placeholder="0,00" required />
          </label>
          <label class="field"
            >Salário líquido (R$)
            <input formControlName="net" inputmode="decimal" placeholder="0,00" required />
          </label>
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
      }
    </app-modal>
  `,
})
export class SalaryEditor {
  readonly closed = output();
  private readonly api = inject(FinanceApi);
  protected readonly month = inject(Month);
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
