import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
import { FinanceApi } from '../core/api';
import { compactBrl, marketTime, percentage, quote, signedPercent } from '../core/format';
import {
  HistoryRange,
  historyRanges,
  InvestmentAsset,
  InvestmentAssetDetail,
  InvestmentHistory,
  InvestmentKind,
  MacroSeries,
} from '../core/models';
import { TextInput } from '../ui/input';
import { ChartPoint, LineChart } from '../ui/line-chart';
import { LoadError } from '../ui/load-error';
import { Modal } from '../ui/modal';

const tabs: { id: InvestmentKind; label: string }[] = [
  { id: 'crypto', label: 'Cripto' },
  { id: 'stock', label: 'Ações' },
  { id: 'fii', label: 'FIIs' },
  { id: 'etf', label: 'ETFs' },
  { id: 'bdr', label: 'BDRs' },
];

const macros: { key: keyof InvestmentsMacroKeys; label: string; kind: 'percent' | 'quote' }[] = [
  { key: 'selic', label: 'Selic', kind: 'percent' },
  { key: 'ipcaMonth', label: 'IPCA no mês', kind: 'percent' },
  { key: 'ipca12m', label: 'IPCA 12 meses', kind: 'percent' },
  { key: 'usdBrl', label: 'Dólar PTAX', kind: 'quote' },
];

type InvestmentsMacroKeys = {
  selic: MacroSeries;
  ipcaMonth: MacroSeries;
  ipca12m: MacroSeries;
  usdBrl: MacroSeries;
};

@Component({
  imports: [LoadError, Modal, TextInput, LineChart],
  templateUrl: './investments.html',
  styleUrl: './investments.scss',
})
export class Investments implements OnDestroy {
  private readonly api = inject(FinanceApi);
  protected readonly tabs = tabs;
  protected readonly macros = macros;
  protected readonly ranges = Object.entries(historyRanges) as [HistoryRange, string][];
  protected readonly quote = quote;
  protected readonly compactBrl = compactBrl;
  protected readonly signedPercent = signedPercent;
  protected readonly percentage = percentage;
  protected readonly marketTime = marketTime;
  protected readonly tab = signal<InvestmentKind>('crypto');
  protected readonly search = signal('');
  protected readonly query = signal('');
  protected readonly selected = signal<InvestmentAsset | null>(null);
  protected readonly selectedMacro = signal<(typeof macros)[number] | null>(null);
  protected readonly range = signal<HistoryRange>('3mo');
  private searchTimer = 0;
  protected readonly overview = rxResource({ stream: () => this.api.investmentsOverview() });
  protected readonly listed = rxResource({
    params: () => ({
      tab: this.tab(),
      search: this.query(),
      overviewFailed: !!this.overview.error(),
    }),
    stream: ({ params }) => {
      if (params.search) {
        return params.tab === 'crypto'
          ? this.api.crypto(params.search)
          : this.api.assets(params.tab, params.search);
      }
      if (params.tab === 'etf' || params.tab === 'bdr' || params.overviewFailed) {
        return params.tab === 'crypto' ? this.api.crypto() : this.api.assets(params.tab);
      }
      return of(null);
    },
  });
  protected readonly detail = rxResource({
    params: () => this.selected(),
    stream: ({ params }) => {
      if (!params) return of(null);
      if (params.kind === 'crypto') {
        return params.id ? this.api.cryptoDetail(params.id) : of(null);
      }
      return this.api.assetDetail(params.symbol);
    },
  });
  protected readonly history = rxResource({
    params: () => ({ asset: this.selected(), range: this.range() }),
    stream: ({ params }) => {
      if (!params.asset || params.range === '3mo') return of(null);
      if (params.asset.kind === 'crypto') {
        return params.asset.id ? this.api.cryptoHistory(params.asset.id, params.range) : of(null);
      }
      return this.api.assetHistory(params.asset.symbol, params.range);
    },
  });
  protected readonly assets = computed(() => {
    const listed = this.listed.value();
    if (listed) return listed;
    const overview = this.overview.value();
    if (!overview) return [];
    if (this.tab() === 'stock') return overview.stocks;
    if (this.tab() === 'fii') return overview.fiis;
    if (this.tab() === 'crypto') return overview.crypto;
    return [];
  });
  protected readonly chartPoints = computed(() =>
    historyPoints(
      this.history.value() ?? this.detail.value()?.history,
      this.range(),
      this.detail.value() ?? this.selected(),
    ),
  );
  protected readonly periodChange = computed(() => {
    const points = this.chartPoints();
    if (points.length < 2 || points[0].value === 0) return null;
    return ((points.at(-1)!.value - points[0].value) / points[0].value) * 100;
  });

  protected setSearch(value: string) {
    this.search.set(value.slice(0, 80));
    window.clearTimeout(this.searchTimer);
    this.searchTimer = window.setTimeout(() => this.query.set(value.trim()), 280);
  }

  protected selectTab(tab: InvestmentKind) {
    window.clearTimeout(this.searchTimer);
    this.tab.set(tab);
    this.search.set('');
    this.query.set('');
  }

  protected open(asset: InvestmentAsset) {
    this.selectedMacro.set(null);
    this.range.set('3mo');
    this.selected.set(asset);
  }

  protected openMacro(item: (typeof macros)[number]) {
    this.selected.set(null);
    this.selectedMacro.set(item);
  }

  protected closeDetail() {
    this.selected.set(null);
    this.selectedMacro.set(null);
    this.range.set('3mo');
  }

  protected shown(): InvestmentAssetDetail | null {
    return this.detail.value() ?? this.selected();
  }

  protected macroSeries(series: MacroSeries): ChartPoint[] {
    return series.series.map((point) => ({
      label: `${point.date.slice(8)}/${point.date.slice(5, 7)}`,
      value: point.value,
    }));
  }

  protected macroValue(series: MacroSeries, kind: 'percent' | 'quote') {
    if (!series.latest) return '—';
    return kind === 'percent' ? percentage(series.latest.value) : quote(series.latest.value);
  }

  protected chartFormat(kind: 'percent' | 'quote' | 'asset') {
    return kind === 'percent' ? percentage : quote;
  }

  protected ratio(value: number | null | undefined) {
    return value == null ? '—' : percentage(value > 1 ? value : value * 100);
  }

  protected decimal(value: number) {
    return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(value);
  }

  ngOnDestroy() {
    window.clearTimeout(this.searchTimer);
  }
}

function historyPoints(
  history: InvestmentHistory | undefined,
  range: HistoryRange,
  quote: InvestmentAssetDetail | InvestmentAsset | null,
): ChartPoint[] {
  const closes = (history?.points ?? [])
    .filter((point) => point.closeBrl != null)
    .map((point) => ({
      label:
        range === '1d'
          ? marketTime(point.at)
          : `${point.date.slice(8)}/${point.date.slice(5, 7)}`,
      value: point.closeBrl!,
    }));
  if (closes.length >= 2) return closes;
  return dayPath(history?.points.at(-1), quote);
}

function dayPath(
  point: InvestmentHistory['points'][number] | undefined,
  quote: InvestmentAssetDetail | InvestmentAsset | null,
): ChartPoint[] {
  const detail = quote as InvestmentAssetDetail | null;
  const open = point?.openBrl ?? detail?.openBrl ?? detail?.previousCloseBrl ?? null;
  const close = point?.closeBrl ?? detail?.priceBrl ?? null;
  if (open == null || close == null) return [];
  const high = point?.highBrl ?? detail?.highBrl ?? Math.max(open, close);
  const low = point?.lowBrl ?? detail?.lowBrl ?? Math.min(open, close);
  const rising = close >= open;
  return [
    { label: 'Abertura', value: open },
    { label: rising ? 'Mínima' : 'Máxima', value: rising ? low : high },
    { label: rising ? 'Máxima' : 'Mínima', value: rising ? high : low },
    { label: 'Fechamento', value: close },
  ];
}
