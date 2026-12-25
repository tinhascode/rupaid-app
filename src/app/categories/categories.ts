import { Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucidePencil, LucidePlus } from '@lucide/angular';
import { FinanceApi } from '../core/api';
import { cents, money, nonBlank, positiveAmount, reais } from '../core/format';
import { Category } from '../core/models';
import { Submission } from '../core/submission';
import { EditorActions } from '../ui/editor-actions';
import { LoadError } from '../ui/load-error';
import { Modal } from '../ui/modal';

@Component({
  imports: [ReactiveFormsModule, LucidePlus, LucidePencil, EditorActions, Modal, LoadError],
  templateUrl: './categories.html',
  styles: `
    .list-item {
      padding-block: 20px;
      gap: 16px;
    }
    .dot {
      width: 20px;
      height: 20px;
    }
    input[type='color'] {
      padding: 4px;
      cursor: pointer;
      width: 72px;
    }
    .row .field:first-child {
      flex: 1;
    }
  `,
})
export class Categories {
  private readonly api = inject(FinanceApi);
  protected readonly money = money;
  protected readonly save = new Submission();
  protected readonly categories = rxResource({
    params: () => this.api.version(),
    stream: () => this.api.categories(),
  });
  protected readonly open = signal(false);
  protected original?: Category;
  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [nonBlank, Validators.maxLength(100)]],
    color: ['#1f6f50', Validators.pattern(/^#[\da-fA-F]{6}$/)],
    limit: ['', (control: AbstractControl) => (control.value ? positiveAmount(control) : null)],
  });

  protected edit(category?: Category) {
    this.original = category;
    this.form.reset({
      name: category?.name ?? '',
      color: category?.color ?? '#1f6f50',
      limit: reais(category?.monthlyLimitCents),
    });
    this.save.error.set('');
    this.open.set(true);
  }

  protected submit() {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { name, color, limit } = this.form.getRawValue();
    this.save.run(
      this.api.saveCategory(
        {
          name: name.trim(),
          color,
          monthlyLimitCents: limit ? cents(limit) : null,
        },
        this.original,
      ),
      () => this.open.set(false),
    );
  }

  protected remove() {
    if (!this.original) return;
    this.save.run(
      this.api.deleteCategory(this.original.id),
      () => this.open.set(false),
      'Esta categoria tem gastos vinculados. Mova ou exclua os gastos antes de removê-la.',
    );
  }
}
