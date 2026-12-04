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
