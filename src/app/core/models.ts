export interface Credentials {
  email: string;
  password: string;
}
export interface TokenResponse {
  accessToken: string;
  expiresIn: number;
}

export interface Category {
  id: string;
  name: string;
  color: string;
}

export interface PaymentMethod {
  id: string;
  code: string;
  name: string;
}

export const expenseTypes = { FIXED: 'Fixo', VARIABLE: 'Variável' };
export const expenseRecurrences = {
  NONE: 'Pontual',
  MONTHLY: 'Todo mês',
  YEARLY: 'Anual',
};
export interface ExpenseInput {
  description: string;
  amountCents: number;
  date: string;
  categoryId: string;
  paymentMethodId: string;
  type: keyof typeof expenseTypes;
  recurrence: keyof typeof expenseRecurrences;
}
export interface Expense extends ExpenseInput {
  id: string;
  cancelledAt: string | null;
  occurrenceDate?: string;
  monthAmountCents?: number;
  category?: Category;
  paymentMethod?: PaymentMethod;
}
export interface SalaryInput {
  grossCents: number;
  netCents: number;
}
export interface SalaryTotals extends SalaryInput {
  discountsCents: number;
}
export interface Salary extends SalaryTotals {
  id: string;
  month: string;
}

export interface DashboardData {
  month: string;
  salary: SalaryTotals | null;
  summary: {
    totalSpentCents: number;
    balanceCents: number | null;
    committedPercent: number | null;
  };
  byCategory: (Category & {
    categoryId: string;
    totalSpentCents: number;
    monthlyLimitCents: number | null;
    limitUsagePercent: number | null;
    exceededCents: number | null;
  })[];
  byType: {
    fixedCents: number;
    variableCents: number;
    fixedPercent: number;
    variablePercent: number;
  };
  comparisonWithPreviousMonth: {
    previousMonth: string;
    previousTotalSpentCents: number;
    diffCents: number;
    diffPercent: number | null;
  };
}
