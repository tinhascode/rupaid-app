export interface Credentials {
  email: string;
  password: string;
}
export interface TokenResponse {
  accessToken: string;
  expiresIn: number;
}

export const notifyChannels = {
  WHATSAPP: 'WhatsApp',
  EMAIL: 'E-mail',
  BOTH: 'WhatsApp e e-mail',
} as const;
export const summaryFrequencies = {
  WEEKLY: 'Semanal',
  MONTHLY: 'Mensal',
} as const;
export type NotifyChannel = keyof typeof notifyChannels;
export type SummaryFrequency = keyof typeof summaryFrequencies;

export interface Profile {
  id: string;
  email: string;
  cpf: string | null;
  phone: string | null;
  birthDate: string | null;
  notifyChannel: NotifyChannel;
  summaryFrequency: SummaryFrequency;
}
export interface ProfileInput {
  cpf?: string | null;
  phone?: string | null;
  birthDate?: string | null;
  notifyChannel?: NotifyChannel;
  summaryFrequency?: SummaryFrequency;
}
export interface WeeklySummaryResult {
  sent: boolean;
  channel: NotifyChannel;
  frequency: SummaryFrequency;
  phone: string | null;
  email: string | null;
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
  effectiveFrom: string;
}
export interface SalaryHistoryItem extends Salary {
  effectiveUntil: string | null;
  current: boolean;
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

export type InvestmentKind = 'crypto' | 'stock' | 'fii' | 'etf' | 'bdr';
export type AssetType = Exclude<InvestmentKind, 'crypto'>;
export const historyRanges = {
  '1d': '1 dia',
  '5d': '5 dias',
  '1mo': '1 mês',
  '3mo': '3 meses',
  '6mo': '6 meses',
  '1y': '1 ano',
} as const;
export type HistoryRange = keyof typeof historyRanges;

export interface InvestmentAsset {
  kind: InvestmentKind;
  id?: string | null;
  symbol: string;
  name: string;
  priceBrl: number | null;
  changePercent: number | null;
  currency: string;
  source: string;
  asOf: string;
  imageUrl?: string | null;
  marketCapBrl?: number | null;
  volume?: number | null;
}

export interface FiiFundamentals {
  referenceDate: string;
  equityBrl: number | null;
  bookValuePerShareBrl: number | null;
  shareholders: number | null;
  source: string;
}

export interface InvestmentHistoryPoint {
  at: string;
  date: string;
  openBrl: number | null;
  highBrl: number | null;
  lowBrl: number | null;
  closeBrl: number | null;
  adjustedCloseBrl: number | null;
  volume: number | null;
}

export interface InvestmentHistory {
  kind: InvestmentKind;
  symbol: string;
  currency: string;
  source: string;
  range: HistoryRange;
  interval: string;
  points: InvestmentHistoryPoint[];
}

export interface InvestmentProfile {
  sector: string | null;
  industry: string | null;
  website: string | null;
  summary: string | null;
  employees: number | null;
}

export interface InvestmentStats {
  priceToBook: number | null;
  trailingPe: number | null;
  dividendYield: number | null;
  bookValueBrl: number | null;
  profitMargin: number | null;
}

export interface InvestmentDividend {
  label: string;
  rateBrl: number | null;
  exDate: string | null;
  paymentDate: string | null;
}

export interface InvestmentAssetDetail extends InvestmentAsset {
  openBrl?: number | null;
  highBrl?: number | null;
  lowBrl?: number | null;
  previousCloseBrl?: number | null;
  changeBrl?: number | null;
  fiftyTwoWeekHighBrl?: number | null;
  fiftyTwoWeekLowBrl?: number | null;
  priceEarnings?: number | null;
  earningsPerShareBrl?: number | null;
  profile?: InvestmentProfile | null;
  stats?: InvestmentStats | null;
  dividends?: InvestmentDividend[];
  history?: InvestmentHistory;
  fiiFundamentals?: FiiFundamentals | null;
}

export interface MacroPoint {
  date: string;
  value: number;
}

export interface MacroSeries {
  latest: MacroPoint | null;
  series: MacroPoint[];
}

export interface InvestmentsMacro {
  selic: MacroSeries;
  ipcaMonth: MacroSeries;
  ipca12m: MacroSeries;
  usdBrl: MacroSeries;
}

export interface InvestmentsOverview {
  macro: InvestmentsMacro;
  indexes: InvestmentAsset[];
  crypto: InvestmentAsset[];
  stocks: InvestmentAsset[];
  fiis: InvestmentAsset[];
}
