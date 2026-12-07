import { describe, expect, it } from 'vitest';
import {
  parseCsv,
  readStravaActivities,
  StravaCsvError,
  stravaDate,
  stravaNumber,
} from './stravaCsv';
import type { CardioSession } from './types';

const today = '2026-12-04';
/**
 * Estrutura do cabeçalho em português (subconjunto, mesma ordem), com as
 * colunas repetidas. Valores sintéticos: nenhum dado real de atividade.
 */
const header = [
  'ID da atividade',
  'Data da atividade',
  'Nome da atividade',
  'Tipo de atividade',
  'Tempo decorrido',
  'Distância',
  'Frequência cardíaca máxima',
  'Tempo decorrido',
  'Tempo de movimentação',
  'Distância',
  'Elevação mínima',
  'Elevação máxima',
];
interface Activity {
  id: string;
  date?: string;
  name?: string;
  type?: string;
  km?: string;
  elapsed?: string;
  moving?: string;
  meters?: string;
  low?: string;
  high?: string;
}
const quote = (value: string) =>
  /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
const line = (a: Activity) =>
  [
    a.id,
    a.date ?? '1 de dez. de 2026, 07:10:00',
    a.name ?? 'Corrida matinal',
    a.type ?? 'Corrida',
    a.elapsed ?? '1900',
    a.km ?? '5,20',
    '',
    a.elapsed ?? '1900',
    a.moving ?? '1800.0',
    a.meters ?? '5203.6',
    a.low ?? '10.2',
    a.high ?? '25.8',
  ]
    .map(quote)
    .join(',');
const csv = (...activities: Activity[]) =>
  [header.join(','), ...activities.map(line)].join('\r\n');
const read = (text: string, existing: CardioSession[] = []) =>
  readStravaActivities(text, existing, today);

describe('Strava: leitura do CSV', () => {
  it('respeita aspas, vírgulas, quebras de linha e aspas duplicadas', () => {
    expect(parseCsv('﻿a,"b, c","d ""e"""\r\n"f\ng",,h\n\n')).toEqual([
      ['a', 'b, c', 'd "e"'],
      ['f\ng', '', 'h'],
    ]);
  });

  it('converte números e datas nos formatos do arquivo', () => {
    expect(stravaNumber('5203.6')).toBe(5203.6);
    expect(stravaNumber('5,20')).toBe(5.2);
    expect(stravaNumber('1.234,5')).toBe(1234.5);
    expect(stravaNumber('')).toBeNull();
    expect(stravaNumber('abc')).toBeNull();
    expect(stravaDate('2 de dez. de 2026, 17:43:16')).toBe('2026-12-02');
    expect(stravaDate('15 de mai. de 2025, 06:00:00')).toBe('2025-05-15');
    expect(stravaDate('3 de set de 2024, 06:00:00')).toBe('2024-09-03');
    expect(stravaDate('Dec 2, 2026, 5:43:16 PM')).toBe('2026-12-02');
    expect(stravaDate('31 de fev. de 2026, 06:00:00')).toBeNull();
    expect(stravaDate('2026-12-02')).toBeNull();
  });
});

describe('Strava: seleção das corridas de rua', () => {
  it('importa só corridas de rua, com o tempo em movimento e a distância em metros', () => {
    const reading = read(
      csv(
        { id: '30', date: '3 de dez. de 2026, 18:00:00' },
        { id: '10', type: 'Treino', low: '', high: '' },
        { id: '11', type: 'Caminhada' },
        { id: '12', type: 'Treino', low: '', high: '' },
        { id: '13', type: 'Corrida em trilha' },
        { id: '14', low: '0.0', high: '0.0' },
        { id: '20', name: 'Longão, com "subidas"', meters: '12000.4' },
      ),
    );
    expect(reading.runs).toEqual([
      {
        id: 'strava-20',
        date: '2026-12-01',
        modality: 'running',
        distanceMeters: 12000,
        durationSeconds: 1800,
        stravaId: '20',
      },
      {
        id: 'strava-30',
        date: '2026-12-03',
        modality: 'running',
        distanceMeters: 5204,
        durationSeconds: 1800,
        stravaId: '30',
      },
    ]);
    expect(reading).toMatchObject({
      treadmill: 1,
      others: 4,
      otherTypes: ['Treino', 'Caminhada', 'Corrida em trilha'],
      duplicates: 0,
      invalid: 0,
    });
  });

  it('usa o tempo decorrido e os km quando faltam tempo em movimento e metros', () => {
    const [run] = read(
      csv({ id: '1', moving: '', meters: '', km: '5,5', elapsed: '2000' }),
    ).runs;
    expect(run).toMatchObject({ distanceMeters: 5500, durationSeconds: 2000 });
  });

  it('não repete corridas já importadas nem as repetidas no arquivo', () => {
    const existing: CardioSession = {
      id: 'strava-1',
      date: '2026-11-01',
      modality: 'running',
      distanceMeters: 5000,
      durationSeconds: 1800,
      stravaId: '1',
    };
    const reading = read(csv({ id: '1' }, { id: '2' }, { id: '2' }), [
      existing,
    ]);
    expect(reading.runs.map((run) => run.stravaId)).toEqual(['2']);
    expect(reading.duplicates).toBe(2);
  });

  it('descarta corridas sem data, distância ou tempo aproveitáveis', () => {
    const reading = read(
      csv(
        { id: '1', date: 'ontem' },
        { id: '2', date: '5 de dez. de 2026, 07:00:00' },
        { id: '3', meters: '0', km: '0' },
        { id: '4', moving: '0', elapsed: '0' },
        { id: '5', moving: '60' },
        { id: 'x' },
      ),
    );
    expect(reading.runs).toEqual([]);
    expect(reading.invalid).toBe(6);
  });

  it('recusa um arquivo sem as colunas do Strava', () => {
    expect(() => read('nome,valor\na,1')).toThrow(StravaCsvError);
    expect(() => read('')).toThrow(StravaCsvError);
  });

  it('aceita o cabeçalho em inglês', () => {
    const english =
      'Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Elapsed Time,Moving Time,Distance,Elevation Low,Elevation High\n' +
      '7,"Dec 1, 2026, 7:10:00 AM",Morning Run,Run,1900,5.20,1900,1800.0,5203.6,10.2,25.8\n' +
      '8,"Dec 1, 2026, 8:10:00 AM",Gym,Workout,1900,0,1900,1800.0,0,,';
    const reading = read(english);
    expect(reading.runs).toHaveLength(1);
    expect(reading.runs[0]).toMatchObject({
      date: '2026-12-01',
      stravaId: '7',
    });
    expect(reading.others).toBe(1);
  });
});
