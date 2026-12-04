import { displayDate, shiftDate } from '../../records/dates';
import type { CardioSession } from './types';

/** Ritmo em segundos por quilômetro; `null` sem distância. */
export function paceSecondsPerKm(
  session: Pick<CardioSession, 'distanceMeters' | 'durationSeconds'>,
): number | null {
  if (session.distanceMeters <= 0 || session.durationSeconds <= 0) return null;
  return (session.durationSeconds * 1000) / session.distanceMeters;
}

/** Velocidade média em km/h; `null` sem tempo. */
export function speedKmh(
  session: Pick<CardioSession, 'distanceMeters' | 'durationSeconds'>,
): number | null {
  if (session.distanceMeters <= 0 || session.durationSeconds <= 0) return null;
  return (session.distanceMeters / 1000 / session.durationSeconds) * 3600;
}

/** Ritmo como "5:29 /km" (ou "1:02:10 /km" acima de uma hora). */
export function formatPace(secondsPerKm: number | null): string {
  if (secondsPerKm === null || !Number.isFinite(secondsPerKm)) return '';
  const total = Math.round(secondsPerKm);
  const h = Math.floor(total / 3600),
    m = Math.floor(total / 60) % 60,
    s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s} /km` : `${m}:${s} /km`;
}

const kmFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const speedFormat = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Distância como "5,2 km". */
export function formatDistance(meters: number): string {
  return `${kmFormat.format(meters / 1000)} km`;
}

/** Velocidade como "10,9 km/h". */
export function formatSpeed(kmh: number | null): string {
  return kmh === null ? '' : `${speedFormat.format(kmh)} km/h`;
}

/** Tempo total como "28:30" ou "1:05:12" (relógio de corrida). */
export function formatClock(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600),
    m = Math.floor(totalSeconds / 60) % 60,
    s = String(totalSeconds % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/**
 * Distância digitada em km ("5", "5,2", "10.55") em metros inteiros;
 * `null` se vazia, inválida ou com mais de três casas decimais.
 */
export function parseDistanceKm(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d{1,4}(\.\d{1,3})?$/.test(normalized)) return null;
  const meters = Math.round(Number(normalized) * 1000);
  return meters > 0 ? meters : null;
}

/** Metros como texto do campo de distância ("5,2"). */
export function distanceInputText(meters: number): string {
  return String(meters / 1000).replace('.', ',');
}

export interface RunSummary {
  count: number;
  distanceMeters: number;
  durationSeconds: number;
  /** Ritmo médio ponderado pela distância. */
  paceSecondsPerKm: number | null;
}

/** Corridas de `from` a `to` (datas civis, inclusive). */
export function summarizeRuns(
  sessions: readonly CardioSession[],
  from: string,
  to: string,
): RunSummary {
  const inRange = sessions.filter(
    (item) =>
      item.modality === 'running' && item.date >= from && item.date <= to,
  );
  const distanceMeters = inRange.reduce(
    (sum, item) => sum + item.distanceMeters,
    0,
  );
  const durationSeconds = inRange.reduce(
    (sum, item) => sum + item.durationSeconds,
    0,
  );
  return {
    count: inRange.length,
    distanceMeters,
    durationSeconds,
    paceSecondsPerKm: paceSecondsPerKm({ distanceMeters, durationSeconds }),
  };
}

/** Resumo dos últimos 7 dias, incluindo hoje. */
export const weeklyRunSummary = (
  sessions: readonly CardioSession[],
  today: string,
) => summarizeRuns(sessions, shiftDate(today, -6), today);

/** Corridas da mais recente para a mais antiga (mesma data: ordem de registro invertida). */
export function runHistory(
  sessions: readonly CardioSession[],
): CardioSession[] {
  return sessions
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.modality === 'running')
    .sort((a, b) =>
      a.item.date === b.item.date
        ? b.index - a.index
        : b.item.date.localeCompare(a.item.date),
    )
    .map(({ item }) => item);
}

export type WorkoutModality = 'strength' | 'running';
/**
 * Aba inicial de Treinos: a modalidade registrada mais recentemente. Sem
 * corridas, ou com musculação no mesmo dia ou depois, abre em Musculação,
 * o comportamento anterior à seção de Corrida.
 */
export function initialModality(
  runs: readonly CardioSession[],
  strengthDates: readonly string[],
): WorkoutModality {
  const lastRun = runs.reduce(
    (latest, item) => (item.date > latest ? item.date : latest),
    '',
  );
  if (!lastRun) return 'strength';
  const lastStrength = strengthDates.reduce(
    (latest, date) => (date > latest ? date : latest),
    '',
  );
  return lastRun > lastStrength ? 'running' : 'strength';
}

/** Corridas exibidas por vez no histórico; “Mostrar mais” acrescenta o mesmo tanto. */
export const RUN_HISTORY_PAGE = 10;

/** Resumo de uma corrida para leitores de tela e confirmações. */
export function describeRun(session: CardioSession) {
  return `corrida de ${formatDistance(session.distanceMeters)} em ${displayDate(session.date)}`;
}

/** Corridas de um período que termina hoje (`days` dias, incluindo hoje). */
export function runsInPeriod(
  sessions: readonly CardioSession[],
  today: string,
  days: number,
): CardioSession[] {
  const from = shiftDate(today, -(days - 1));
  return runHistory(sessions)
    .filter((item) => item.date >= from && item.date <= today)
    .reverse();
}

/** Segunda-feira da semana de uma data civil. */
export function weekStart(date: string): string {
  const weekday = new Date(`${date}T12:00:00`).getDay();
  return shiftDate(date, -((weekday + 6) % 7));
}

export interface DistanceBar {
  /** Data inicial do agrupamento (o dia ou a segunda-feira da semana). */
  start: string;
  distanceMeters: number;
  count: number;
}
/**
 * Distância somada por dia (`day`) ou por semana iniciada na segunda-feira
 * (`week`), em ordem cronológica. Semanas sem corrida aparecem com zero,
 * para o gráfico mostrar as pausas.
 */
export function distanceBars(
  runs: readonly CardioSession[],
  today: string,
  days: number,
  bucket: 'day' | 'week',
): DistanceBar[] {
  const first = shiftDate(today, -(days - 1));
  const keyOf = (date: string) => (bucket === 'day' ? date : weekStart(date));
  const bars = new Map<string, DistanceBar>();
  const step = bucket === 'day' ? 1 : 7;
  for (let key = keyOf(first); key <= today; key = shiftDate(key, step))
    bars.set(key, { start: key, distanceMeters: 0, count: 0 });
  for (const item of runs) {
    if (item.date < first || item.date > today) continue;
    const bar = bars.get(keyOf(item.date));
    if (!bar) continue;
    bar.distanceMeters += item.distanceMeters;
    bar.count += 1;
  }
  return [...bars.values()];
}

/** Marcas de distância dos recordes de ritmo (corridas desta distância ou mais). */
export const RUN_RECORD_DISTANCES = [
  { meters: 5000, label: '5 km', short: '5 km' },
  { meters: 10000, label: '10 km', short: '10 km' },
  { meters: 21097, label: '21,1 km (meia maratona)', short: 'Meia maratona' },
  { meters: 42195, label: '42,2 km (maratona)', short: 'Maratona' },
] as const;
/** Ritmo geral só conta a partir de 1 km, para trechos curtos não distorcerem. */
export const RUN_PACE_MIN_METERS = 1000;

export interface RunRecord {
  id: string;
  label: string;
  /** Valor principal já formatado. */
  value: string;
  /** Complemento do valor sem corrida de origem (maior semana, total). */
  detail?: string;
  /** Marcas por distância: distância mínima e nome curto da marca. */
  targetMeters?: number;
  short?: string;
  /** Corrida de origem; ausente nos totais e na maior semana. */
  session?: CardioSession;
  /** Explicação quando ainda não há corrida que se qualifique. */
  missing?: string;
}

/** O primeiro (mais antigo) vence o empate: o recorde é de quem chegou antes. */
function best(
  sessions: readonly CardioSession[],
  score: (item: CardioSession) => number,
) {
  return [...sessions]
    .sort((a, b) => a.date.localeCompare(b.date))
    .reduce<CardioSession | undefined>(
      (current, item) =>
        !current || score(item) > score(current) ? item : current,
      undefined,
    );
}

/**
 * Recordes pessoais de todo o histórico. Como cada registro guarda só o total
 * da corrida (sem parciais), o recorde de 5 km é o melhor ritmo entre as
 * corridas de 5 km ou mais, e assim por diante.
 */
export function runRecords(sessions: readonly CardioSession[]): RunRecord[] {
  const runs = sessions.filter((item) => item.modality === 'running');
  const pace = (item: CardioSession) => -(paceSecondsPerKm(item) ?? Infinity);
  const longest = best(runs, (item) => item.distanceMeters);
  const longestTime = best(runs, (item) => item.durationSeconds);
  const fastest = best(
    runs.filter((item) => item.distanceMeters >= RUN_PACE_MIN_METERS),
    pace,
  );
  const weeks = new Map<string, number>();
  for (const item of runs) {
    const key = weekStart(item.date);
    weeks.set(key, (weeks.get(key) ?? 0) + item.distanceMeters);
  }
  const topWeek = [...weeks].sort(
    ([a, x], [b, y]) => y - x || a.localeCompare(b),
  )[0];
  const total = runs.reduce((sum, item) => sum + item.distanceMeters, 0);
  const records: RunRecord[] = [
    longest
      ? {
          id: 'longest',
          label: 'Corrida mais longa',
          value: formatDistance(longest.distanceMeters),
          session: longest,
        }
      : { id: 'longest', label: 'Corrida mais longa', value: '', missing: '' },
    longestTime
      ? {
          id: 'longest-time',
          label: 'Mais tempo correndo',
          value: formatClock(longestTime.durationSeconds),
          session: longestTime,
        }
      : {
          id: 'longest-time',
          label: 'Mais tempo correndo',
          value: '',
          missing: '',
        },
    fastest
      ? {
          id: 'fastest',
          label: 'Melhor ritmo',
          value: formatPace(paceSecondsPerKm(fastest)),
          session: fastest,
        }
      : {
          id: 'fastest',
          label: 'Melhor ritmo',
          value: '',
          missing: 'Conta a partir de 1 km.',
        },
    ...RUN_RECORD_DISTANCES.map(({ meters, label, short }) => {
      const record = best(
        runs.filter((item) => item.distanceMeters >= meters),
        pace,
      );
      return record
        ? {
            id: `pace-${meters}`,
            label: `Melhor ritmo em ${label} ou mais`,
            value: formatPace(paceSecondsPerKm(record)),
            session: record,
            targetMeters: meters,
            short,
          }
        : {
            id: `pace-${meters}`,
            label: `Melhor ritmo em ${label} ou mais`,
            value: '',
            targetMeters: meters,
            short,
            missing: `Ainda sem corrida de ${label.split(' (')[0]} ou mais.`,
          };
    }),
    topWeek
      ? {
          id: 'top-week',
          label: 'Maior semana',
          value: formatDistance(topWeek[1]),
          detail: `semana de ${displayDate(topWeek[0])}`,
        }
      : { id: 'top-week', label: 'Maior semana', value: '', missing: '' },
    {
      id: 'total',
      label: 'Total acumulado',
      value: formatDistance(total),
      detail: `em ${runs.length} ${runs.length === 1 ? 'corrida' : 'corridas'}`,
    },
  ];
  return records;
}
