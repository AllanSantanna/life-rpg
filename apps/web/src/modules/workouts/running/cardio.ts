import { shiftDate } from '../../records/dates';
import type { CardioSession } from './types';

/**
 * Mapa cardiorrespiratório: estimativas orientativas a partir das corridas.
 * Não mede volume pulmonar (isso exige espirometria) nem substitui exame.
 * Método, fontes e limites: README de Treinos, seção "Mapa cardiorrespiratório".
 */

/** Faixas compartilhadas com a Recuperação estimada do mapa muscular. */
export type CardioTone =
  'ready' | 'recovering' | 'tired' | 'fatigued' | 'unknown';
export function cardioTone(percent: number | null): CardioTone {
  if (percent === null) return 'unknown';
  if (percent >= 90) return 'ready';
  if (percent >= 70) return 'recovering';
  if (percent >= 50) return 'tired';
  return 'fatigued';
}

// --- Condicionamento (VDOT de Daniels e Gilbert) ---------------------------

/** Custo de oxigênio (ml·kg⁻¹·min⁻¹) a uma velocidade em metros por minuto. */
export function oxygenCost(metersPerMinute: number): number {
  return -4.6 + 0.182258 * metersPerMinute + 0.000104 * metersPerMinute ** 2;
}
/** Fração do VO2máx sustentável por uma duração em minutos. */
export function sustainableFraction(minutes: number): number {
  return (
    0.8 +
    0.1894393 * Math.exp(-0.012778 * minutes) +
    0.2989558 * Math.exp(-0.1932605 * minutes)
  );
}
/** Faixa em que as equações foram ajustadas (provas de 1,5 km à maratona). */
export const VDOT_MIN_METERS = 1500;
export const VDOT_MIN_MINUTES = 3.5;
export const VDOT_MAX_MINUTES = 300;

/**
 * VDOT de uma corrida, ou `null` fora da faixa do método. Todas as corridas
 * entram; uma corrida leve dá um VDOT menor que uma prova, por isso o mapa usa
 * o melhor valor de cada período.
 */
export function vdot(session: CardioSession): number | null {
  if (session.modality !== 'running') return null;
  const minutes = session.durationSeconds / 60;
  if (
    session.distanceMeters < VDOT_MIN_METERS ||
    minutes < VDOT_MIN_MINUTES ||
    minutes > VDOT_MAX_MINUTES
  )
    return null;
  const value =
    oxygenCost(session.distanceMeters / minutes) / sustainableFraction(minutes);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Janela do nível atual: corridas mais antigas mostram só o histórico. */
export const FITNESS_WINDOW_DAYS = 90;

export interface FitnessEstimate {
  /** Melhor VDOT de todo o histórico (100%). */
  best: { value: number; session: CardioSession } | null;
  /** Melhor VDOT dos últimos 90 dias. */
  current: { value: number; session: CardioSession } | null;
  /** Atual em relação ao melhor, 0 a 100; `null` sem corrida recente. */
  percent: number | null;
  /** Corridas dentro da faixa do método consideradas no histórico. */
  runs: number;
}

function strongest(sessions: readonly CardioSession[]) {
  let found: { value: number; session: CardioSession } | null = null;
  for (const session of [...sessions].sort((a, b) =>
    a.date.localeCompare(b.date),
  )) {
    const value = vdot(session);
    if (value !== null && (!found || value > found.value))
      found = { value, session };
  }
  return found;
}

export function fitnessEstimate(
  sessions: readonly CardioSession[],
  today: string,
): FitnessEstimate {
  const runs = sessions.filter(
    (item) => item.date <= today && vdot(item) !== null,
  );
  const best = strongest(runs);
  const from = shiftDate(today, -(FITNESS_WINDOW_DAYS - 1));
  const current = strongest(runs.filter((item) => item.date >= from));
  return {
    best,
    current,
    percent:
      best && current
        ? Math.min(100, Math.round((100 * current.value) / best.value))
        : null,
    runs: runs.length,
  };
}

// --- Recuperação aeróbica (carga por esforço percebido × minutos) ----------

/** Esforço assumido quando a corrida não informa (moderado na escala 1–10). */
export const DEFAULT_RUN_EFFORT = 5;
/** Meia-vida da carga, a mesma do mapa muscular. */
export const AEROBIC_HALF_LIFE_HOURS = 48;
/** Escala da carga: 30 min a esforço 5 (150) logo após a corrida ≈ 61%. */
export const AEROBIC_LOAD_SCALE = 300;
export const AEROBIC_WINDOW_DAYS = 14;

/** Carga da sessão (método session-RPE): esforço percebido × minutos. */
export function aerobicLoad(session: CardioSession): number {
  return (
    (session.effort ?? DEFAULT_RUN_EFFORT) * (session.durationSeconds / 60)
  );
}

/**
 * Fim do dia civil local da corrida, em milissegundos. Sem horário gravado, o
 * cálculo usa o menor tempo decorrido possível (como o mapa muscular faz com
 * sessões antigas): nunca subestima a carga residual.
 */
function endOfDay(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year!, month! - 1, day! + 1).getTime();
}

export interface AerobicRecovery {
  /** 0 a 99; `null` sem corrida nos últimos 14 dias. */
  percent: number | null;
  /** Carga residual somada. */
  residual: number;
  /** Corridas consideradas na janela. */
  runs: number;
  /** Corridas da janela sem esforço informado (usaram o esforço 5). */
  assumedEffort: number;
}

export function aerobicRecovery(
  sessions: readonly CardioSession[],
  today: string,
  now: number,
): AerobicRecovery {
  const from = shiftDate(today, -(AEROBIC_WINDOW_DAYS - 1));
  const recent = sessions.filter(
    (item) =>
      item.modality === 'running' && item.date >= from && item.date <= today,
  );
  const residual = recent.reduce((sum, item) => {
    const hours = Math.max(0, (now - endOfDay(item.date)) / 3_600_000);
    return sum + aerobicLoad(item) * 2 ** (-hours / AEROBIC_HALF_LIFE_HOURS);
  }, 0);
  return {
    percent: recent.length
      ? Math.min(99, Math.round(100 * Math.exp(-residual / AEROBIC_LOAD_SCALE)))
      : null,
    residual,
    runs: recent.length,
    assumedEffort: recent.filter((item) => item.effort === undefined).length,
  };
}

const vdotFormat = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
export const formatVdot = (value: number) => vdotFormat.format(value);
