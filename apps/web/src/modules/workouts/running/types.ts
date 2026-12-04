/**
 * Modalidades de cardio (v11; `stravaId` desde a v12). A lista `records.cardioSessions` foi pensada
 * para receber outras modalidades (caminhada, bicicleta…); hoje só há corrida.
 * Ampliar o vocabulário exige nova versão de armazenamento.
 */
export type CardioModality = 'running';
export const cardioModalities: readonly CardioModality[] = ['running'];

/** Tipo opcional da corrida, só para organização do histórico. */
export type RunKind =
  'easy' | 'long' | 'intervals' | 'tempo' | 'race' | 'other';
export const runKinds: readonly RunKind[] = [
  'easy',
  'long',
  'intervals',
  'tempo',
  'race',
  'other',
];
export const runKindLabels: Record<RunKind, string> = {
  easy: 'Leve',
  long: 'Longão',
  intervals: 'Intervalado',
  tempo: 'Ritmo forte',
  race: 'Prova',
  other: 'Outro',
};

export interface CardioSession {
  id: string;
  date: string;
  modality: CardioModality;
  /** Distância em metros (inteiro, evita arredondamento de decimais). */
  distanceMeters: number;
  /** Tempo total em segundos (inteiro). */
  durationSeconds: number;
  kind?: RunKind;
  /** Esforço percebido de 1 (muito leve) a 10 (máximo). */
  effort?: number;
  notes?: string;
  /**
   * “ID da atividade” no Strava, quando a corrida veio do `activities.csv`
   * (v12). Só dígitos; evita importar a mesma atividade duas vezes.
   */
  stravaId?: string;
}

/** Formato do ID da atividade do Strava (só dígitos). */
export const STRAVA_ID_PATTERN = /^\d{1,20}$/;

/** Até 1.000 km por registro. */
export const RUN_DISTANCE_MAX_METERS = 1_000_000;
/** Até 99 h 59 min 59 s, o limite do seletor de duração. */
export const RUN_DURATION_MAX_SECONDS = 99 * 3600 + 3599;
/** Acima disso a combinação distância × tempo é quase certamente um erro. */
export const RUN_SPEED_MAX_KMH = 50;
export const RUN_EFFORT_MIN = 1;
export const RUN_EFFORT_MAX = 10;
