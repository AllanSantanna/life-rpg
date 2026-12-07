import { isDate } from '../../records/dates';
import { speedKmh } from './calculations';
import {
  RUN_DISTANCE_MAX_METERS,
  RUN_DURATION_MAX_SECONDS,
  RUN_SPEED_MAX_KMH,
  STRAVA_ID_PATTERN,
  type CardioSession,
} from './types';

/** Acima disso o arquivo não é um `activities.csv` comum. */
export const STRAVA_CSV_MAX_BYTES = 20 * 1024 * 1024;

/** Resultado da leitura do `activities.csv`, antes de qualquer gravação. */
export interface StravaReading {
  /** Corridas de rua novas, da mais antiga para a mais recente. */
  runs: CardioSession[];
  /** Corridas sem GPS e sem elevação (esteira). */
  treadmill: number;
  /** Atividades que não são corrida (treino, caminhada, pedalada, trilha…). */
  others: number;
  /** Tipos dessas atividades, do mais frequente ao menos frequente. */
  otherTypes: string[];
  /** Corridas já importadas antes ou repetidas no próprio arquivo. */
  duplicates: number;
  /** Corridas sem data, distância ou tempo aproveitáveis. */
  invalid: number;
}

export class StravaCsvError extends Error {}

/**
 * Lê um CSV (RFC 4180): campos entre aspas podem ter vírgulas, quebras de
 * linha e aspas duplicadas (`""`). Aceita BOM e quebras `\r\n`.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (source[i + 1] === '"') {
        field += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += char;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim()));
}

/**
 * Colunas usadas, nos idiomas de exportação conhecidos (português e inglês).
 * “Distância” e “Tempo decorrido” aparecem duas vezes: a primeira em km
 * (texto do idioma) e a segunda em metros/segundos, mais precisa.
 */
const columns = {
  id: ['ID da atividade', 'Activity ID'],
  date: ['Data da atividade', 'Activity Date'],
  type: ['Tipo de atividade', 'Activity Type'],
  elapsed: ['Tempo decorrido', 'Elapsed Time'],
  moving: ['Tempo de movimentação', 'Moving Time'],
  distance: ['Distância', 'Distance'],
  elevationLow: ['Elevação mínima', 'Elevation Low'],
  elevationHigh: ['Elevação máxima', 'Elevation High'],
} as const;
type Column = keyof typeof columns;
const runTypes = ['Corrida', 'Run'];

/** Posições de cada coluna, na ordem em que aparecem no cabeçalho. */
function headerIndex(header: readonly string[]) {
  const index = (column: Column) =>
    header.flatMap((name, i) =>
      (columns[column] as readonly string[]).includes(name.trim()) ? [i] : [],
    );
  return Object.fromEntries(
    (Object.keys(columns) as Column[]).map((column) => [column, index(column)]),
  ) as Record<Column, number[]>;
}

/** Número em qualquer dos formatos do arquivo: `5210.3`, `5,21`, `1.234,5`. */
export function stravaNumber(value: string | undefined): number | null {
  const text = value?.trim() ?? '';
  if (!text) return null;
  const normalized = text.includes(',')
    ? text.replace(/\./g, '').replace(',', '.')
    : text;
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  return Number(normalized);
}

const months: Record<string, number> = {
  jan: 1,
  fev: 2,
  feb: 2,
  mar: 3,
  abr: 4,
  apr: 4,
  mai: 5,
  may: 5,
  jun: 6,
  jul: 7,
  ago: 8,
  aug: 8,
  set: 9,
  sep: 9,
  out: 10,
  oct: 10,
  nov: 11,
  dez: 12,
  dec: 12,
};
const pad = (value: number) => String(value).padStart(2, '0');
const month = (name: string) => months[name.toLowerCase().slice(0, 3)];

/**
 * Data civil `AAAA-MM-DD` da atividade, como está escrita no arquivo:
 * “2 de dez. de 2026, 17:43:16” (português) ou “Dec 2, 2026, 5:43:16 PM”
 * (inglês). O horário e o fuso não são usados.
 */
export function stravaDate(value: string | undefined): string | null {
  const text = value?.trim() ?? '';
  const pt = /^(\d{1,2}) de ([a-zç]+)\.? de (\d{4})/i.exec(text);
  const en = /^([a-z]+)\.? (\d{1,2}), (\d{4})/i.exec(text);
  const parts = pt
    ? { day: Number(pt[1]), month: month(pt[2]!), year: pt[3] }
    : en
      ? { day: Number(en[2]), month: month(en[1]!), year: en[3] }
      : null;
  if (!parts?.month) return null;
  const date = `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
  return isDate(date) ? date : null;
}

/**
 * Seleciona as corridas de rua do `activities.csv` do Strava: tipo “Corrida”
 * (trilha e corrida virtual são outros tipos) com elevação registrada, sinal
 * de GPS. Corridas sem elevação são esteira. A duração é o tempo em
 * movimento (o decorrido só quando falta). Nada é gravado aqui.
 *
 * @throws StravaCsvError quando o arquivo não tem as colunas esperadas.
 */
export function readStravaActivities(
  text: string,
  existing: readonly CardioSession[],
  today: string,
): StravaReading {
  const [header, ...rows] = parseCsv(text);
  const at = headerIndex(header ?? []);
  if (
    !at.id.length ||
    !at.date.length ||
    !at.type.length ||
    !at.distance.length
  )
    throw new StravaCsvError(
      'Este arquivo não parece ser o activities.csv do Strava. Escolha o arquivo activities.csv da pasta exportada.',
    );
  const cell = (row: readonly string[], column: Column, occurrence = 0) => {
    const position = at[column][occurrence];
    return position === undefined ? undefined : row[position];
  };
  const known = new Set(existing.map((item) => item.stravaId));
  const reading: StravaReading = {
    runs: [],
    treadmill: 0,
    others: 0,
    otherTypes: [],
    duplicates: 0,
    invalid: 0,
  };
  const otherTypes = new Map<string, number>();
  for (const row of rows) {
    const type = cell(row, 'type')?.trim() ?? '';
    if (!runTypes.includes(type)) {
      reading.others += 1;
      if (type) otherTypes.set(type, (otherTypes.get(type) ?? 0) + 1);
      continue;
    }
    const low = stravaNumber(cell(row, 'elevationLow'));
    const high = stravaNumber(cell(row, 'elevationHigh'));
    if (!low && !high) {
      reading.treadmill += 1;
      continue;
    }
    const stravaId = cell(row, 'id')?.trim() ?? '';
    const date = stravaDate(cell(row, 'date'));
    const meters =
      stravaNumber(cell(row, 'distance', 1)) ??
      (stravaNumber(cell(row, 'distance')) ?? 0) * 1000;
    const seconds =
      stravaNumber(cell(row, 'moving')) ||
      stravaNumber(cell(row, 'elapsed', 1)) ||
      stravaNumber(cell(row, 'elapsed'));
    const session: CardioSession = {
      id: `strava-${stravaId}`,
      date: date ?? '',
      modality: 'running',
      distanceMeters: Math.round(meters),
      durationSeconds: Math.round(seconds ?? 0),
      stravaId,
    };
    const speed = speedKmh(session);
    if (
      !STRAVA_ID_PATTERN.test(stravaId) ||
      !date ||
      date > today ||
      session.distanceMeters <= 0 ||
      session.distanceMeters > RUN_DISTANCE_MAX_METERS ||
      session.durationSeconds <= 0 ||
      session.durationSeconds > RUN_DURATION_MAX_SECONDS ||
      speed === null ||
      speed > RUN_SPEED_MAX_KMH
    ) {
      reading.invalid += 1;
      continue;
    }
    if (known.has(stravaId)) {
      reading.duplicates += 1;
      continue;
    }
    known.add(stravaId);
    reading.runs.push(session);
  }
  reading.runs.sort((a, b) => a.date.localeCompare(b.date));
  reading.otherTypes = [...otherTypes]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([type]) => type);
  return reading;
}
