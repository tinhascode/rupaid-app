import { Component, inject, input, OnInit, output } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FinanceApi } from '../core/api';
import { cents, Month, nonBlank, positiveAmount, reais, today } from '../core/format';
import { Expense, expenseTypes, paymentMethods } from '../core/models';
import { Submission } from '../core/submission';
import { EditorActions } from '../ui/editor-actions';
import { LoadError } from '../ui/load-error';
import { Modal } from '../ui/modal';

@Component({
  selector: 'app-expense-editor',
  imports: [ReactiveFormsModule, RouterLink, EditorActions, Modal, LoadError],
  templateUrl: './expense-editor.html',
})
export class ExpenseEditor implements OnInit {
  readonly original = input<Expense>();
  readonly closed = output();
  private readonly api = inject(FinanceApi);
  private readonly month = inject(Month);
  protected readonly methods = Object.entries(paymentMethods);
  protected readonly types = Object.entries(expenseTypes);
  protected readonly save = new Submission();
  protected readonly categories = rxResource({ stream: () => this.api.categories() });
  protected readonly form = inject(FormBuilder).nonNullable.group({
    description: ['', [nonBlank, Validators.maxLength(255)]],
    amount: ['', positiveAmount],
    date: ['', [Validators.required, Validators.pattern(/^\d{4}-\d{2}-\d{2}$/)]],
    categoryId: ['', Validators.required],
    paymentMethod: ['PIX' as keyof typeof paymentMethods, Validators.required],
    type: ['VARIABLE' as keyof typeof expenseTypes, Validators.required],
  });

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
      paymentMethod: expense?.paymentMethod ?? 'PIX',
      type: expense?.type ?? 'VARIABLE',
    });
  }

  protected submit() {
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

  protected remove() {
    const expense = this.original();
    if (expense) this.save.run(this.api.deleteExpense(expense.id), () => this.closed.emit());
  }
}
