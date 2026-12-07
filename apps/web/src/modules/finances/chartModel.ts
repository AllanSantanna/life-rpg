import type { LifeRecords } from '../records/types';
import { daysBetween } from '../records/dates';
import { financialHistory, financialSummary, localQuoteDate } from './ledger';

export const chartPeriods = [
  { days: 7, label: 'Semanal' },
  { days: 30, label: 'Mensal' },
  { days: 365, label: 'Anual' },
] as const;
export type ChartPeriod = (typeof chartPeriods)[number]['days'];
export type ChartView = 'cash' | 'wealth' | 'invested';
/**
 * Datas em que o valor dos investimentos pode mudar: operações, avaliações e
 * cotações, a partir da primeira operação. Receitas, despesas e contas não
 * criam pontos na visão de patrimônio investido.
 */
function investedDates(records: LifeRecords) {
  const first = records.investmentEntries
    .map((item) => item.date)
    .sort()
    .at(0);
  const ledger = records.finance;
  const dates = new Set([
    ...records.investmentEntries.map((item) => item.date),
    ...(ledger?.valuations ?? []).map((item) => item.date),
    ...[
      ...(ledger?.quotes ?? []),
      ...(ledger?.usdQuotes ?? []),
      ...(ledger?.marketQuotes ?? []),
    ].map((item) => localQuoteDate(item.observedAt)),
  ]);
  return (date: string) =>
    first !== undefined && date >= first && dates.has(date);
}
type Summary = ReturnType<typeof financialSummary>;
function viewValue(summary: Summary, view: ChartView) {
  if (view === 'cash') return summary.cash;
  if (view === 'wealth') return summary.wealth;
  return summary.unpriced ? null : summary.investments;
}
export function wealthChartModel(
  records: LifeRecords,
  today: string,
  days: ChartPeriod,
  view: ChartView = 'wealth',
) {
  const relevant = view === 'invested' ? investedDates(records) : () => true;
  const points = financialHistory(records, today).flatMap((point) => {
    const value = viewValue(point, view);
    return value !== null &&
      relevant(point.date) &&
      daysBetween(today, point.date) < days
      ? [{ ...point, value }]
      : [];
  });
  const first = points[0];
  const last = points.at(-1);
  const change =
    first && last && points.length > 1 ? last.value - first.value : null;
  // Percentuais sobre bases zero ou negativas não expressam crescimento relativo.
  const percent =
    change !== null && first && first.value > 0
      ? (change / first.value) * 100
      : null;
  const current = financialSummary(records, today);
  return {
    points,
    current,
    currentValue: viewValue(current, view),
    change,
    percent,
    trend:
      change === null || change === 0 ? 'neutral' : change > 0 ? 'up' : 'down',
  };
}
export interface ChartCoordinate {
  x: number;
  y: number;
}
/** Bézier limitada ao retângulo dos pontos vizinhos: passa pelas amostras sem overshoot. */
export function smoothWealthPath(points: readonly ChartCoordinate[]) {
  if (points.length < 2) return '';
  return points.reduce((path, point, index) => {
    const previous = points[index - 1];
    if (!previous) return `M ${point.x} ${point.y}`;
    const third = (point.x - previous.x) / 3;
    return `${path} C ${previous.x + third} ${previous.y}, ${point.x - third} ${point.y}, ${point.x} ${point.y}`;
  }, '');
}
