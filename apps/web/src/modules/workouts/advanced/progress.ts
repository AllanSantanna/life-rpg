import {
  completedSessions,
  consideredSets,
  exerciseHistory,
  periodDays,
  personalRecords,
  sessionVolume,
  volumeForDays,
  type TrainingPeriod,
} from './calculations';
import type { Exercise, WorkoutSession } from './types';

/**
 * Leituras de “Meu Progresso”. Somente apresentação: reutiliza os cálculos de
 * `calculations.ts` (séries válidas de sessões concluídas) sem gravar nada nem
 * alterar regras. Nenhuma métrica estimada (como 1RM) é calculada aqui.
 */

/** Diferença de repetições ainda tratada como a mesma faixa de repetições. */
export const REP_RANGE_TOLERANCE = 2;

export interface TopSet {
  weight: number;
  reps: number;
  date: string;
  planName: string;
}

/** Série mais pesada da sessão; no empate, a com mais repetições. */
export function topSet(
  sets: readonly { weight: number; reps: number }[],
): { weight: number; reps: number } | null {
  return sets.reduce<{ weight: number; reps: number } | null>(
    (best, set) =>
      best === null ||
      set.weight > best.weight ||
      (set.weight === best.weight && set.reps > best.reps)
        ? { weight: set.weight, reps: set.reps }
        : best,
    null,
  );
}

export type Comparison =
  | { status: 'empty' }
  | { status: 'insufficient'; now: TopSet }
  | {
      status: 'improved' | 'reduced' | 'same' | 'not-comparable';
      before: TopSet;
      now: TopSet;
      /** Diferença mostrada: carga (kg) ou repetições com a mesma carga. */
      delta: { kind: 'load' | 'reps'; value: number } | null;
    };

/**
 * Antes × Agora: série principal (mais pesada) da primeira e da última sessão
 * do período. Só declara melhora ou redução quando as séries são comparáveis:
 * mesma carga (compara repetições), uma série domina a outra em carga e
 * repetições, ou repetições na mesma faixa (até ±2) para comparar a carga.
 * Mais carga com bem menos repetições (ou o contrário) não é declarado.
 */
export function compareProgress(
  sessions: readonly WorkoutSession[],
  exerciseId: string,
  today: string,
  period: TrainingPeriod,
): Comparison {
  const points = exerciseHistory(sessions, exerciseId, today, period).flatMap(
    (point) => {
      const top = topSet(point.sets);
      return top ? [{ ...top, date: point.date, planName: point.name }] : [];
    },
  );
  const now = points.at(-1);
  if (!now) return { status: 'empty' };
  const before = points[0]!;
  if (points.length < 2) return { status: 'insufficient', now };
  const dw = Math.round((now.weight - before.weight) * 100) / 100;
  const dr = now.reps - before.reps;
  if (dw === 0 && dr === 0) return { status: 'same', before, now, delta: null };
  if (dw === 0)
    return {
      status: dr > 0 ? 'improved' : 'reduced',
      before,
      now,
      delta: { kind: 'reps', value: dr },
    };
  const dominates = (dw > 0 && dr >= 0) || (dw < 0 && dr <= 0);
  if (dominates || Math.abs(dr) <= REP_RANGE_TOLERANCE)
    return {
      status: dw > 0 ? 'improved' : 'reduced',
      before,
      now,
      delta: { kind: 'load', value: dw },
    };
  return { status: 'not-comparable', before, now, delta: null };
}

/** Pontos do gráfico principal: maior carga válida de cada sessão. */
export function loadPoints(
  sessions: readonly WorkoutSession[],
  exerciseId: string,
  today: string,
  period: TrainingPeriod,
) {
  return exerciseHistory(sessions, exerciseId, today, period).map((p) => ({
    id: p.id,
    date: p.date,
    name: p.name,
    value: p.load,
  }));
}

/** Exercícios com ao menos uma série válida concluída, do mais recente. */
export function trainedExercises(
  sessions: readonly WorkoutSession[],
  today: string,
): Exercise[] {
  const seen = new Map<string, Exercise>();
  for (const session of completedSessions(sessions, today).reverse())
    for (const entry of session.exercises)
      if (!seen.has(entry.exercise.id) && consideredSets(entry).length)
        seen.set(entry.exercise.id, entry.exercise);
  return [...seen.values()];
}

export interface ExerciseRecord {
  exercise: Exercise;
  /** Maior carga (série real). Em empate, a mais antiga, como antes. */
  load: TopSet;
  /** Sem carga adicional (0 kg): mais repetições registradas. */
  unloaded: boolean;
  records: ReturnType<typeof personalRecords>;
}

/** Recordes de todos os exercícios treinados, por nome. Histórico completo. */
export function exerciseRecords(
  sessions: readonly WorkoutSession[],
  today: string,
): ExerciseRecord[] {
  return trainedExercises(sessions, today)
    .flatMap((exercise) => {
      const records = personalRecords(sessions, exercise.id, today);
      const best = records.load;
      if (!best) return [];
      const unloaded = best.weight === 0;
      // Exercício só com 0 kg: a marca é a de mais repetições (byLoad).
      const shown = unloaded ? records.byLoad[0]! : best;
      const planName =
        completedSessions(sessions, today).find(
          (s) =>
            s.date === shown.date &&
            s.exercises.some((e) => e.sets.some((set) => set.id === shown.id)),
        )?.planName ?? '';
      return [
        {
          exercise,
          load: {
            weight: shown.weight,
            reps: shown.reps,
            date: shown.date,
            planName,
          },
          unloaded,
          records,
        },
      ];
    })
    .sort((a, b) =>
      a.exercise.name.localeCompare(b.exercise.name, 'pt-BR', {
        sensitivity: 'base',
      }),
    );
}

export interface RecordHighlights {
  /** Maior carga entre todos os exercícios; no empate, a mais antiga. */
  heaviest: (TopSet & { exercise: Exercise }) | null;
  /** Sessão com mais carga movimentada (séries válidas); no empate, a mais antiga. */
  bestSession: { volume: number; date: string; planName: string } | null;
}

/**
 * Destaques dos Recordes, do histórico completo. A maior carga sai das marcas
 * de cada exercício (`exerciseRecords`; exercícios só com 0 kg não contam) e a
 * melhor sessão usa o mesmo volume válido da carga movimentada (`sessionVolume`).
 */
export function recordHighlights(
  records: readonly ExerciseRecord[],
  sessions: readonly WorkoutSession[],
  today: string,
): RecordHighlights {
  let heaviest: RecordHighlights['heaviest'] = null;
  for (const record of records) {
    if (record.unloaded) continue;
    const { load } = record;
    if (
      !heaviest ||
      load.weight > heaviest.weight ||
      (load.weight === heaviest.weight && load.date < heaviest.date)
    )
      heaviest = { ...load, exercise: record.exercise };
  }
  let bestSession: RecordHighlights['bestSession'] = null;
  for (const session of completedSessions(sessions, today)) {
    const volume = sessionVolume(session);
    if (volume > 0 && (!bestSession || volume > bestSession.volume))
      bestSession = { volume, date: session.date, planName: session.planName };
  }
  return { heaviest, bestSession };
}

/**
 * Volume do período: séries válidas (as mesmas do Mapa muscular e dos
 * recordes) e carga movimentada (soma de carga × repetições dessas séries,
 * igual ao volume válido já existente). Aquecimento e séries não concluídas
 * ficam de fora.
 */
export function volumeSummary(
  sessions: readonly WorkoutSession[],
  today: string,
  period: TrainingPeriod,
) {
  const selected = completedSessions(sessions, today, period);
  return {
    sessions: selected,
    validSets: selected.reduce(
      (sum, s) =>
        sum + s.exercises.reduce((n, e) => n + consideredSets(e).length, 0),
      0,
    ),
    load: volumeForDays(sessions, today, periodDays[period]),
  };
}
