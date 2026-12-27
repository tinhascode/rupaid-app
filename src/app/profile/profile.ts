import { Component, computed, effect, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import {
  LucideCake,
  LucideEyeOff,
  LucideIdCard,
  LucideLogOut,
  LucideMail,
  LucideMessageCircle,
  LucideMoon,
  LucidePhone,
  LucideSend,
  LucideSparkles,
  LucideUserRound,
} from '@lucide/angular';
import { forkJoin, map } from 'rxjs';
import { FinanceApi } from '../core/api';
import {
  birthdayFallsInRange,
  currentMonthRange,
  currentWeekRange,
  dayMonth,
  digits,
  formatCpf,
  formatPhone,
  isValidCpf,
  isValidPhone,
  localPhoneDigits,
  money,
  monthLabel,
  monthsInRange,
  percentage,
  today,
} from '../core/format';
import {
  Expense,
  notifyChannels,
  Profile as ProfileData,
  ProfileInput,
  summaryFrequencies,
  WeeklySummaryResult,
} from '../core/models';
import { Preferences } from '../core/preferences';
import { Session } from '../core/session';
import { Submission } from '../core/submission';
import { TextInput } from '../ui/input';
import { LoadError } from '../ui/load-error';
import { SelectField } from '../ui/select';

const optionalCpf: ValidatorFn = (control) =>
  !control.value || isValidCpf(control.value) ? null : { cpf: true };
const optionalPhone: ValidatorFn = (control) =>
  !control.value || isValidPhone(control.value) ? null : { phone: true };
const optionalBirthDate: ValidatorFn = (control) => {
  const value = String(control.value ?? '');
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01' || value > today()) {
    return { birthDate: true };
  }
  return null;
};

@Component({
  imports: [
    ReactiveFormsModule,
    TextInput,
    SelectField,
    LoadError,
    LucideCake,
    LucideEyeOff,
    LucideIdCard,
    LucideLogOut,
    LucideMail,
    LucideMessageCircle,
    LucideMoon,
    LucidePhone,
    LucideSend,
    LucideSparkles,
    LucideUserRound,
  ],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile {
  private readonly api = inject(FinanceApi);
  protected readonly preferences = inject(Preferences);
  protected readonly session = inject(Session);
  protected readonly money = (cents: number) =>
    this.preferences.settings().hideAmounts ? 'R$ ••••' : money(cents);
  protected readonly dayMonth = dayMonth;
  protected readonly today = today;
  protected readonly week = currentWeekRange();
  protected readonly month = currentMonthRange();
  protected readonly monthLabel = monthLabel;
  protected readonly percent = percentage;
  protected readonly frequency = signal<'WEEKLY' | 'MONTHLY'>('WEEKLY');
  protected readonly channelOptions = Object.entries(notifyChannels).map(([value, label]) => ({
    value,
    label,
  }));
  protected readonly frequencyOptions = Object.entries(summaryFrequencies).map(
    ([value, label]) => ({ value, label }),
  );
  protected readonly save = new Submission();
  protected readonly send = new Submission();
  protected readonly saved = signal(false);
  protected readonly sentTo = signal('');
  protected readonly submitted = signal(false);
  protected readonly profile = rxResource({ stream: () => this.api.profile() });
  protected readonly preview = rxResource({
    params: () => ({ revision: this.api.version(), frequency: this.frequency() }),
    stream: ({ params }) => {
      const range = params.frequency === 'MONTHLY' ? this.month : this.week;
      const months = monthsInRange(range.start, range.end);
      return forkJoin({
        dashboard: this.api.dashboard(today().slice(0, 7)),
        pages: forkJoin(months.map((month) => this.api.expenses(month, ''))),
      }).pipe(
        map(({ dashboard, pages }) => {
          const expenses = pages
            .flat()
            .filter((item) => {
              const day = item.occurrenceDate ?? item.date;
              return day >= range.start && day <= range.end;
            })
            .sort((left, right) =>
              (right.occurrenceDate ?? right.date).localeCompare(left.occurrenceDate ?? left.date),
            );
          const weekTotal = expenses.reduce(
            (sum, item) => sum + (item.monthAmountCents ?? item.amountCents),
            0,
          );
          const byCategory = new Map<string, { name: string; color: string; total: number }>();
          for (const item of expenses) {
            const name = item.category?.name ?? 'Outros';
            const current = byCategory.get(name);
            byCategory.set(name, {
              name,
              color: item.category?.color ?? '#597067',
              total: (current?.total ?? 0) + (item.monthAmountCents ?? item.amountCents),
            });
          }
          return {
            dashboard,
            expenses,
            weekTotal,
            periodTotal:
              params.frequency === 'MONTHLY' ? dashboard.summary.totalSpentCents : weekTotal,
            categories: [...byCategory.values()].sort((left, right) => right.total - left.total),
          };
        }),
      );
    },
  });
  protected readonly form = inject(FormBuilder).nonNullable.group({
    cpf: ['', optionalCpf],
    phone: ['', optionalPhone],
    birthDate: ['', optionalBirthDate],
    notifyChannel: ['WHATSAPP' as 'WHATSAPP' | 'EMAIL' | 'BOTH'],
    summaryFrequency: ['WEEKLY' as 'WEEKLY' | 'MONTHLY'],
  });
  protected readonly previewRange = computed(() =>
    this.frequency() === 'MONTHLY' ? this.month : this.week,
  );
  protected readonly birthdayThisPeriod = computed(() =>
    birthdayFallsInRange(
      this.profile.hasValue() ? this.profile.value().birthDate : null,
      this.previewRange().start,
      this.previewRange().end,
    ),
  );
  protected readonly options = [
    { key: 'dark', label: 'Modo escuro', description: 'Usar o tema escuro em todas as telas.' },
    {
      key: 'hideAmounts',
      label: 'Ocultar valores no resumo',
      description: 'Esconder os valores em reais na tela inicial.',
    },
    {
      key: 'reduceMotion',
      label: 'Reduzir animações',
      description: 'Pular a abertura e reduzir as transições entre telas.',
    },
  ] as const;

  constructor() {
    effect(() => {
      const data = this.profile.hasValue() ? this.profile.value() : null;
      if (!data) return;
      this.form.reset({
        cpf: data.cpf ? formatCpf(data.cpf) : '',
        phone: data.phone ? formatPhone(data.phone) : '',
        birthDate: data.birthDate ?? '',
        notifyChannel: data.notifyChannel ?? 'WHATSAPP',
        summaryFrequency: data.summaryFrequency ?? 'WEEKLY',
      });
      this.frequency.set(data.summaryFrequency ?? 'WEEKLY');
    });
    this.form.controls.summaryFrequency.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((value) => {
        this.frequency.set(value);
      });
  }

  protected email() {
    return (this.profile.hasValue() ? this.profile.value().email : '') || this.session.email;
  }

  protected phone() {
    return this.profile.hasValue() ? this.profile.value().phone : null;
  }

  protected submit() {
    this.submitted.set(true);
    this.saved.set(false);
    this.form.markAllAsTouched();
    const original = this.profile.hasValue() ? this.profile.value() : null;
    if (!original || this.form.invalid) return;
    const patch = this.diff(original);
    if (!Object.keys(patch).length) {
      this.saved.set(true);
      return;
    }
    this.save.run(this.api.updateProfile(patch), () => {
      this.saved.set(true);
      this.profile.reload();
    });
  }

  protected channel() {
    return this.profile.hasValue()
      ? (this.profile.value().notifyChannel ?? 'WHATSAPP')
      : this.form.controls.notifyChannel.value;
  }

  protected deliveryDirty() {
    const data = this.profile.hasValue() ? this.profile.value() : null;
    if (!data) return false;
    const { notifyChannel, summaryFrequency, phone } = this.form.getRawValue();
    return (
      (data.notifyChannel ?? 'WHATSAPP') !== notifyChannel ||
      (data.summaryFrequency ?? 'WEEKLY') !== summaryFrequency ||
      (data.phone ? localPhoneDigits(data.phone) : '') !== localPhoneDigits(phone)
    );
  }

  protected canSend() {
    const data = this.profile.hasValue() ? this.profile.value() : null;
    if (!data || this.deliveryDirty()) return false;
    if ((data.notifyChannel ?? 'WHATSAPP') === 'EMAIL') return true;
    return Boolean(data.phone);
  }

  protected sendHint() {
    if (this.deliveryDirty()) {
      return 'Salve o canal, a frequência e o telefone antes de enviar.';
    }
    if (!this.canSend()) {
      return 'Cadastre e salve um telefone para receber o resumo no WhatsApp.';
    }
    return '';
  }

  protected sendSummary() {
    this.sentTo.set('');
    if (!this.canSend()) return;
    this.send.run(this.api.sendWeeklySummary(), (result) => {
      this.sentTo.set(this.destination(result));
    });
  }

  protected scheduleLabel() {
    return this.frequency() === 'MONTHLY'
      ? 'No último dia do mês, às 20h, no horário de Brasília.'
      : 'Todo domingo às 20h, no horário de Brasília.';
  }

  protected expenseDay(item: Expense) {
    return item.occurrenceDate ?? item.date;
  }

  protected expenseAmount(item: Expense) {
    return item.monthAmountCents ?? item.amountCents;
  }

  private diff(original: ProfileData): ProfileInput {
    const { cpf, phone, birthDate, notifyChannel, summaryFrequency } = this.form.getRawValue();
    const next: ProfileInput = {};
    const nextCpf = digits(cpf) || null;
    const nextPhone = localPhoneDigits(phone) || null;
    const nextBirth = birthDate || null;
    if ((original.cpf ?? null) !== nextCpf) next.cpf = nextCpf;
    if ((original.phone ? localPhoneDigits(original.phone) : null) !== nextPhone) {
      next.phone = nextPhone;
    }
    if ((original.birthDate ?? null) !== nextBirth) next.birthDate = nextBirth;
    if ((original.notifyChannel ?? 'WHATSAPP') !== notifyChannel) {
      next.notifyChannel = notifyChannel;
    }
    if ((original.summaryFrequency ?? 'WEEKLY') !== summaryFrequency) {
      next.summaryFrequency = summaryFrequency;
    }
    return next;
  }

  private destination(result: WeeklySummaryResult) {
    return [result.phone ? formatPhone(result.phone) : '', result.email ?? '']
      .filter(Boolean)
      .join(' e ');
  }
}
