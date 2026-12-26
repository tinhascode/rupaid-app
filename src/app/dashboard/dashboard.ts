import { Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  LucideArrowUpRight,
  LucideEye,
  LucideEyeOff,
  LucidePencil,
  LucideWallet,
} from '@lucide/angular';
import { FinanceApi } from '../core/api';
import { money, Month, monthLabel, percentage } from '../core/format';
import { Preferences } from '../core/preferences';
import { CategoryMark } from '../ui/category-mark';
import { LoadError } from '../ui/load-error';
import { MonthPicker } from '../ui/month-picker';
import { SalaryEditor } from './salary-editor';

@Component({
  imports: [
    CategoryMark,
    LoadError,
    MonthPicker,
    SalaryEditor,
    RouterLink,
    LucideWallet,
    LucideEye,
    LucideEyeOff,
    LucidePencil,
    LucideArrowUpRight,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly api = inject(FinanceApi);
  private readonly month = inject(Month);
  protected readonly preferences = inject(Preferences);
  protected readonly money = (cents: number) =>
    this.preferences.settings().hideAmounts ? 'R$ ••••' : money(cents);
  protected readonly abs = Math.abs;
  protected readonly percent = percentage;
  protected readonly monthLabel = monthLabel;
  protected readonly editing = signal(false);
  protected readonly data = rxResource({
    params: () => ({ month: this.month.value(), revision: this.api.version() }),
    stream: ({ params }) => this.api.dashboard(params.month),
  });
}
