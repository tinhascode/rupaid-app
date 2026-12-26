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
