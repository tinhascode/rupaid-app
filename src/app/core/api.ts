import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, InjectionToken, signal } from '@angular/core';
import { catchError, of, tap, throwError } from 'rxjs';
import {
  AssetType,
  Category,
  DashboardData,
  Expense,
  ExpenseInput,
  HistoryRange,
  InvestmentAsset,
  InvestmentAssetDetail,
  InvestmentHistory,
  InvestmentsOverview,
  PaymentMethod,
  Profile,
  ProfileInput,
  Salary,
  SalaryHistoryItem,
  SalaryInput,
  WeeklySummaryResult,
} from './models';

export const API_URL = new InjectionToken<string>('Rupaid API', {
  factory: () => 'http://localhost:3000',
});

export function changedFields<T extends object>(original: T, input: T): Partial<T> {
  const patch: Partial<T> = {};
  for (const key of Object.keys(input) as (keyof T)[]) {
    if (input[key] !== original[key]) patch[key] = input[key];
  }
  return patch;
}

export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    switch (error.status) {
      case 0:
        return 'Não foi possível conectar ao servidor. Tente novamente.';
      case 400:
        return 'Confira os campos preenchidos e tente novamente.';
      case 401:
        return 'E-mail ou senha inválidos.';
      case 404:
        return 'Registro não encontrado.';
      case 409:
        return 'Este CPF ou telefone já está em uso.';
      case 503:
        return 'O serviço está indisponível agora. Tente novamente.';
      case 429: {
        const seconds = Number(error.headers.get('Retry-After'));
        return `Muitas tentativas. Aguarde ${seconds > 0 ? `${seconds} segundos` : 'um momento'} e tente novamente.`;
      }
    }
  }
  return 'Não foi possível concluir a operação. Tente novamente.';
}

@Injectable({ providedIn: 'root' })
export class FinanceApi {
  private readonly http = inject(HttpClient);
  private readonly url = inject(API_URL);
  private readonly revision = signal(0);
  readonly version = this.revision.asReadonly();
  private readonly invalidate = () => this.revision.update((value) => value + 1);

  dashboard(month: string) {
    return this.http.get<DashboardData>(`${this.url}/dashboard/${month}`);
  }

  profile() {
    return this.http.get<Profile>(`${this.url}/me`);
  }

  updateProfile(input: ProfileInput) {
    return this.http.patch<Profile>(`${this.url}/me`, input);
  }

  sendWeeklySummary() {
    return this.http.post<WeeklySummaryResult>(`${this.url}/notifications/weekly-summary`, {});
  }

  salary(month: string) {
    return this.http
      .get<Salary>(`${this.url}/salaries/${month}`)
      .pipe(
        catchError((error: HttpErrorResponse) =>
          error.status === 404 ? of(null) : throwError(() => error),
        ),
      );
  }

  salaries() {
    return this.http.get<SalaryHistoryItem[]>(`${this.url}/salaries`);
  }

  saveSalary(month: string, input: SalaryInput) {
    return this.http.put<Salary>(`${this.url}/salaries/${month}`, input).pipe(tap(this.invalidate));
  }

  categories() {
    return this.http.get<Category[]>(`${this.url}/categories`);
  }

  paymentMethods() {
    return this.http.get<PaymentMethod[]>(`${this.url}/payment-methods`);
  }

  expenses(month: string, categoryId: string) {
    const params = { month, limit: 100, ...(categoryId && { categoryId }) };
    return this.http.get<Expense[]>(`${this.url}/expenses`, { params });
  }

  saveExpense(input: ExpenseInput, original?: Expense) {
    const url = `${this.url}/expenses`;
    if (!original) return this.http.post<Expense>(url, input).pipe(tap(this.invalidate));
    const patch: Partial<ExpenseInput> & { cancelledAt?: null } = changedFields(original, input);
    if (patch.recurrence === 'NONE' && original.cancelledAt) patch.cancelledAt = null;
    return Object.keys(patch).length
      ? this.http.patch<Expense>(`${url}/${original.id}`, patch).pipe(tap(this.invalidate))
      : of(original);
  }

  setExpenseCancellation(id: string, cancelledAt: string | null) {
    return this.http
      .patch<Expense>(`${this.url}/expenses/${id}`, { cancelledAt })
      .pipe(tap(this.invalidate));
  }

  investmentsOverview() {
    return this.http.get<InvestmentsOverview>(`${this.url}/investments/overview`);
  }

  crypto(search = '') {
    const params = { limit: 20, ...(search && { search }) };
    return this.http.get<InvestmentAsset[]>(`${this.url}/investments/crypto`, { params });
  }

  assets(type: AssetType, search = '') {
    const params = { type, limit: 20, ...(search && { search }) };
    return this.http.get<InvestmentAsset[]>(`${this.url}/investments/assets`, { params });
  }

  cryptoDetail(id: string) {
    return this.http.get<InvestmentAssetDetail>(
      `${this.url}/investments/crypto/${encodeURIComponent(id)}`,
    );
  }

  cryptoHistory(id: string, range: HistoryRange) {
    return this.http.get<InvestmentHistory>(
      `${this.url}/investments/crypto/${encodeURIComponent(id)}/history`,
      { params: { range } },
    );
  }

  assetDetail(ticker: string) {
    return this.http.get<InvestmentAssetDetail>(
      `${this.url}/investments/assets/${encodeURIComponent(ticker)}`,
    );
  }

  assetHistory(ticker: string, range: HistoryRange) {
    return this.http.get<InvestmentHistory>(
      `${this.url}/investments/assets/${encodeURIComponent(ticker)}/history`,
      { params: { range } },
    );
  }

  deleteExpense(id: string) {
    return this.http.delete<void>(`${this.url}/expenses/${id}`).pipe(tap(this.invalidate));
  }
}
