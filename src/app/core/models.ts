export interface Credentials {
  email: string;
  password: string;
}
export interface TokenResponse {
  accessToken: string;
  expiresIn: number;
}

export interface CategoryInput {
  name: string;
  color: string;
  monthlyLimitCents: number | null;
}
export interface Category extends CategoryInput {
  id: string;
}

export const paymentMethods = {
  PIX: 'Pix',
  DEBIT: 'Débito',
  CREDIT: 'Crédito',
  CASH: 'Dinheiro',
  OTHER: 'Outro',
};
export const expenseTypes = { FIXED: 'Fixo', VARIABLE: 'Variável' };
export interface ExpenseInput {
  description: string;
  amountCents: number;
  date: string;
  categoryId: string;
  paymentMethod: keyof typeof paymentMethods;
  type: keyof typeof expenseTypes;
}
export interface Expense extends ExpenseInput {
  id: string;
  category?: Omit<Category, 'monthlyLimitCents'>;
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
  byCategory: (CategoryInput & {
    categoryId: string;
    totalSpentCents: number;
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
