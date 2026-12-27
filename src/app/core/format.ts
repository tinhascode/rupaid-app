import { computed, Injectable, signal } from '@angular/core';
import { ValidatorFn } from '@angular/forms';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const percent = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
export const money = (cents: number) => currency.format(cents / 100);
export const percentage = (value: number) => `${percent.format(value)}%`;

export function quote(value: number | null | undefined) {
  if (value == null) return '—';
  const digits = Math.abs(value) >= 1 ? 2 : Math.abs(value) >= 0.01 ? 4 : 8;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: digits,
  }).format(value);
}

export function compactBrl(value: number | null | undefined) {
  if (value == null) return '—';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

export function signedPercent(value: number | null | undefined) {
  if (value == null) return '—';
  return `${value > 0 ? '+' : ''}${percentage(value)}`;
}

export function marketTime(value: string) {
  return new Date(value).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
export const reais = (cents?: number | null) =>
  cents == null ? '' : (cents / 100).toFixed(2).replace('.', ',');

export function cents(text: string): number {
  const value = text.trim();
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value)) return NaN;
  const [integer, fraction = ''] = value.replaceAll('.', '').split(',');
  const result = Number(integer + fraction.padEnd(2, '0'));
  return Number.isSafeInteger(result) ? result : NaN;
}

export const positiveAmount: ValidatorFn = (control) =>
  cents(control.value) > 0 ? null : { amount: true };
export const nonBlank: ValidatorFn = (control) =>
  control.value.trim() ? null : { required: true };

export function today(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function monthLabel(month: string) {
  const label = new Date(`${month}-01T12:00:00Z`).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return label[0].toUpperCase() + label.slice(1);
}

export function digits(value: string) {
  return value.replace(/\D/g, '');
}

export function formatCpf(value: string) {
  const next = digits(value).slice(0, 11);
  if (next.length <= 3) return next;
  if (next.length <= 6) return `${next.slice(0, 3)}.${next.slice(3)}`;
  if (next.length <= 9) return `${next.slice(0, 3)}.${next.slice(3, 6)}.${next.slice(6)}`;
  return `${next.slice(0, 3)}.${next.slice(3, 6)}.${next.slice(6, 9)}-${next.slice(9)}`;
}

export function localPhoneDigits(value: string) {
  let next = digits(value);
  if (next.startsWith('55') && next.length > 11) next = next.slice(2);
  return next.slice(0, 11);
}

export function formatPhone(value: string) {
  const next = localPhoneDigits(value);
  if (!next) return '';
  if (next.length <= 2) return `(${next}`;
  if (next.length <= 6) return `(${next.slice(0, 2)}) ${next.slice(2)}`;
  if (next.length <= 10) return `(${next.slice(0, 2)}) ${next.slice(2, 6)}-${next.slice(6)}`;
  return `(${next.slice(0, 2)}) ${next.slice(2, 7)}-${next.slice(7)}`;
}

export function isValidCpf(value: string) {
  const cpf = digits(value);
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const check = (length: number, factor: number) => {
    let sum = 0;
    for (let index = 0; index < length; index++) sum += Number(cpf[index]) * (factor - index);
    const rest = (sum * 10) % 11;
    return (rest === 10 ? 0 : rest) === Number(cpf[length]);
  };
  return check(9, 10) && check(10, 11);
}

export function isValidPhone(value: string) {
  const local = localPhoneDigits(value);
  return (local.length === 10 || local.length === 11) && !local.startsWith('0');
}

export function addDays(date: string, days: number) {
  const [year, month, day] = date.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`;
}

export function currentWeekRange(todayIso = today()) {
  const [year, month, day] = todayIso.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const start = addDays(todayIso, weekday === 0 ? -6 : 1 - weekday);
  return { start, end: addDays(start, 6) };
}

export function monthsInRange(start: string, end: string) {
  const months: string[] = [];
  let cursor = start.slice(0, 7);
  const last = end.slice(0, 7);
  while (cursor <= last) {
    months.push(cursor);
    const [year, month] = cursor.split('-').map(Number);
    const next = new Date(Date.UTC(year, month, 1));
    cursor = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  return months;
}

export function birthdayFallsInRange(birthDate: string | null, start: string, end: string) {
  if (!birthDate) return false;
  for (let cursor = start; cursor <= end; cursor = addDays(cursor, 1)) {
    if (birthDate.slice(5) === cursor.slice(5)) return true;
  }
  return false;
}

export function dayMonth(date: string) {
  return `${date.slice(8)}/${date.slice(5, 7)}`;
}

export function currentMonthRange(todayIso = today()) {
  const month = todayIso.slice(0, 7);
  const [year, monthNumber] = month.split('-').map(Number);
  const last = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return {
    start: `${month}-01`,
    end: `${month}-${String(last).padStart(2, '0')}`,
    month,
  };
}

@Injectable({ providedIn: 'root' })
export class Month {
  readonly value = signal(today().slice(0, 7));
  readonly label = computed(() => monthLabel(this.value()));

  shift(delta: number) {
    const date = new Date(`${this.value()}-01T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + delta);
    this.value.set(date.toISOString().slice(0, 7));
  }
}
