import { Component, inject, input, OnInit, output } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FinanceApi } from '../core/api';
import { cents, Month, nonBlank, positiveAmount, reais, today } from '../core/format';
import { Expense, expenseRecurrences, expenseTypes, PaymentMethod } from '../core/models';
import { Submission } from '../core/submission';
import { CategoryMark } from '../ui/category-mark';
import { EditorActions } from '../ui/editor-actions';
import { TextInput } from '../ui/input';
import { LoadError } from '../ui/load-error';
import { Modal } from '../ui/modal';
import { SelectField, SelectOption } from '../ui/select';

@Component({
  selector: 'app-expense-editor',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CategoryMark,
    EditorActions,
    Modal,
    LoadError,
    TextInput,
    SelectField,
  ],
  templateUrl: './expense-editor.html',
  styles: `
    .choices {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
      gap: 8px;
    }
    .choices button {
      display: grid;
      justify-items: center;
      gap: 6px;
      min-height: 76px;
      padding: 10px 6px;
      border: 1px solid var(--borda-campo);
      border-radius: 14px;
      font-size: 0.72rem;
      font-weight: 600;
    }
    .choices button.selected {
      border-color: var(--tone);
      background: color-mix(in srgb, var(--tone) 14%, transparent);
    }
    .label {
      font-weight: 550;
      font-size: 0.85rem;
    }
    .recurrence {
      margin-top: 18px;
      padding-top: 16px;
      border-top: 1px solid var(--linha);
    }
  `,
})
export class ExpenseEditor implements OnInit {
  readonly original = input<Expense>();
  readonly closed = output();
  private readonly api = inject(FinanceApi);
  private readonly month = inject(Month);
  protected readonly typeOptions: SelectOption[] = Object.entries(expenseTypes).map(
    ([value, label]) => ({ value, label }),
  );
  protected readonly recurrenceOptions: SelectOption[] = Object.entries(expenseRecurrences).map(
    ([value, label]) => ({ value, label }),
  );
  protected readonly today = today;
  protected readonly save = new Submission();
  protected readonly categories = rxResource({ stream: () => this.api.categories() });
  protected readonly methods = rxResource({ stream: () => this.api.paymentMethods() });
  protected readonly form = inject(FormBuilder).nonNullable.group({
    description: ['', [nonBlank, Validators.maxLength(255)]],
    amount: ['', positiveAmount],
    date: ['', [Validators.required, Validators.pattern(/^\d{4}-\d{2}-\d{2}$/)]],
    categoryId: ['', Validators.required],
    paymentMethodId: ['', Validators.required],
    type: ['VARIABLE' as keyof typeof expenseTypes, Validators.required],
    recurrence: ['NONE' as keyof typeof expenseRecurrences, Validators.required],
  });
  protected cancelDate = today();
  protected submitted = false;

  ngOnInit() {
    const expense = this.original();
    const current = today();
    this.form.patchValue({
      description: expense?.description ?? '',
      amount: reais(expense?.amountCents),
      date:
        expense?.date ??
        (current.startsWith(this.month.value()) ? current : `${this.month.value()}-01`),
      categoryId: expense?.categoryId ?? '',
      paymentMethodId: expense?.paymentMethodId ?? '',
      type: expense?.type ?? 'VARIABLE',
      recurrence: expense?.recurrence ?? 'NONE',
    });
    const start = expense?.date ?? this.form.controls.date.value;
    this.cancelDate = today() < start ? start : today();
  }

  protected submit() {
    this.submitted = true;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { amount, description, ...fields } = this.form.getRawValue();
    this.save.run(
      this.api.saveExpense(
        {
          ...fields,
          description: description.trim(),
          amountCents: cents(amount),
        },
        this.original(),
      ),
      () => {
        this.month.value.set(fields.date.slice(0, 7));
        this.closed.emit();
      },
    );
  }

  protected pick(id: string) {
    this.form.controls.categoryId.setValue(id);
  }

  protected remove() {
    const expense = this.original();
    if (expense) this.save.run(this.api.deleteExpense(expense.id), () => this.closed.emit());
  }

  protected methodOptions(methods: PaymentMethod[]): SelectOption[] {
    return methods.map((method) => ({ value: method.id, label: method.name }));
  }

  protected cancelRecurrence() {
    const expense = this.original();
    if (!expense || this.cancelDate < expense.date) return;
    this.save.run(this.api.setExpenseCancellation(expense.id, this.cancelDate), () =>
      this.closed.emit(),
    );
  }

  protected reactivate() {
    const expense = this.original();
    if (expense) {
      this.save.run(this.api.setExpenseCancellation(expense.id, null), () => this.closed.emit());
    }
  }
}
