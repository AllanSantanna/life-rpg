import { describe, expect, it } from 'vitest';
import {
  createInitialPlayerState,
  isPlayerState,
  migratePlayerState,
} from '../../../app/playerState';
import { applyRecordCommand, isLifeRecords } from '../../records/commands';
import { assertPillarCommand } from '../../records/pillarModules';
import { recordReward } from '../../records/progression';
import {
  emptyRecords,
  type LifeRecords,
  type RecordCommand,
} from '../../records/types';
import {
  distanceBars,
  distanceInputText,
  formatClock,
  formatDistance,
  formatPace,
  formatSpeed,
  paceSecondsPerKm,
  parseDistanceKm,
  runHistory,
  runRecords,
  runsInPeriod,
  speedKmh,
  weekStart,
  weeklyRunSummary,
} from './calculations';
import type { CardioSession } from './types';

const today = '2026-12-04';
const apply = (records: LifeRecords, command: RecordCommand) =>
  applyRecordCommand(records, command, today);
const run = (
  id: string,
  overrides: Partial<CardioSession> = {},
): CardioSession => ({
  id,
  date: today,
  modality: 'running',
  distanceMeters: 5200,
  durationSeconds: 1710,
  ...overrides,
});
const save = (value: CardioSession): RecordCommand => ({
  type: 'saveCardioSession',
  value,
});

describe('Corrida: cálculos', () => {
  it('calcula ritmo e velocidade a partir de distância e tempo', () => {
    const session = run('r');
    expect(paceSecondsPerKm(session)).toBeCloseTo(328.85, 1);
    expect(formatPace(paceSecondsPerKm(session))).toBe('5:29 /km');
    expect(formatSpeed(speedKmh(session))).toBe('10,9 km/h');
    expect(paceSecondsPerKm({ distanceMeters: 0, durationSeconds: 60 })).toBe(
      null,
    );
    expect(formatPace(null)).toBe('');
    expect(formatPace(3725)).toBe('1:02:05 /km');
  });

  it('formata distância e tempo no padrão brasileiro', () => {
    expect(formatDistance(5200)).toBe('5,2 km');
    expect(formatDistance(10000)).toBe('10 km');
    expect(formatDistance(21097)).toBe('21,1 km');
    expect(formatClock(1710)).toBe('28:30');
    expect(formatClock(3912)).toBe('1:05:12');
    expect(distanceInputText(5250)).toBe('5,25');
  });

  it('interpreta a distância digitada com vírgula ou ponto', () => {
    expect(parseDistanceKm('5')).toBe(5000);
    expect(parseDistanceKm('5,2')).toBe(5200);
    expect(parseDistanceKm(' 10.55 ')).toBe(10550);
    expect(parseDistanceKm('0,001')).toBe(1);
    for (const invalid of ['', '0', '0,0', 'abc', '5,2345', '-3', '5 km'])
      expect(parseDistanceKm(invalid)).toBeNull();
  });

  it('resume os últimos 7 dias com ritmo médio ponderado pela distância', () => {
    const sessions = [
      run('a', {
        date: '2026-12-04',
        distanceMeters: 5000,
        durationSeconds: 1500,
      }),
      run('b', {
        date: '2026-11-28',
        distanceMeters: 10000,
        durationSeconds: 3600,
      }),
      run('c', {
        date: '2026-11-27',
        distanceMeters: 8000,
        durationSeconds: 2400,
      }),
    ];
    const summary = weeklyRunSummary(sessions, today);
    expect(summary).toMatchObject({
      count: 2,
      distanceMeters: 15000,
      durationSeconds: 5100,
    });
    expect(summary.paceSecondsPerKm).toBe(340);
    expect(weeklyRunSummary([], today).paceSecondsPerKm).toBeNull();
  });

  it('ordena o histórico da mais recente para a mais antiga', () => {
    const sessions = [
      run('a', { date: '2026-12-01' }),
      run('b', { date: '2026-12-04' }),
      run('c', { date: '2026-12-04' }),
    ];
    expect(runHistory(sessions).map((item) => item.id)).toEqual([
      'c',
      'b',
      'a',
    ]);
  });
});

describe('Corrida: evolução e recordes', () => {
  it('começa a semana na segunda-feira', () => {
    expect(weekStart('2026-12-04')).toBe('2026-11-30'); // sexta
    expect(weekStart('2026-11-30')).toBe('2026-11-30'); // segunda
    expect(weekStart('2026-12-06')).toBe('2026-11-30'); // domingo
  });

  it('filtra o período em ordem cronológica e soma barras com zeros', () => {
    const sessions = [
      run('b', { date: '2026-12-03', distanceMeters: 3000 }),
      run('a', { date: '2026-11-20', distanceMeters: 5000 }),
      run('fora', { date: '2026-10-01' }),
    ];
    const period = runsInPeriod(sessions, today, 30);
    expect(period.map((item) => item.id)).toEqual(['a', 'b']);
    const weeks = distanceBars(period, today, 30, 'week');
    expect(weeks[0]!.start).toBe('2026-11-02');
    expect(weeks.at(-1)).toEqual({
      start: '2026-11-30',
      distanceMeters: 3000,
      count: 1,
    });
    expect(weeks.find((bar) => bar.start === '2026-11-16')).toMatchObject({
      distanceMeters: 5000,
    });
    expect(weeks.filter((bar) => bar.count === 0)).toHaveLength(3);
    const daysBars = distanceBars(period, today, 7, 'day');
    expect(daysBars).toHaveLength(7);
    expect(daysBars.find((bar) => bar.start === '2026-12-03')).toMatchObject({
      distanceMeters: 3000,
    });
  });

  it('recordes: empate fica com a corrida mais antiga', () => {
    const records = runRecords([
      run('nova', {
        date: '2026-12-02',
        distanceMeters: 5000,
        durationSeconds: 1500,
      }),
      run('antiga', {
        date: '2026-11-02',
        distanceMeters: 5000,
        durationSeconds: 1500,
      }),
    ]);
    expect(records.find((item) => item.id === 'fastest')?.session?.id).toBe(
      'antiga',
    );
    expect(records.find((item) => item.id === 'longest')?.session?.id).toBe(
      'antiga',
    );
    expect(records.find((item) => item.id === 'pace-10000')).toMatchObject({
      value: '',
      missing: 'Ainda sem corrida de 10 km ou mais.',
    });
  });
});

describe('Corrida: registros', () => {
  it('grava a corrida e marca o dia como treinado no mesmo comando', () => {
    const records = apply(emptyRecords(), save(run('r1')));
    expect(records.cardioSessions).toEqual([run('r1')]);
    expect(records.workouts).toEqual([{ date: today, trained: true }]);
    expect(isLifeRecords(records)).toBe(true);
  });

  it('substitui um "Não treinei" do dia pela corrida', () => {
    const marked = apply(emptyRecords(), {
      type: 'saveWorkout',
      value: { date: today, trained: false },
    });
    expect(apply(marked, save(run('r1'))).workouts).toEqual([
      { date: today, trained: true },
    ]);
  });

  it('mantém o XP de 1 dia treinado, sem somar por corrida', () => {
    const one = apply(emptyRecords(), save(run('r1')));
    const two = apply(
      one,
      save(run('r2', { distanceMeters: 21000, durationSeconds: 7200 })),
    );
    expect(recordReward(two, [], today)).toBe(recordReward(one, [], today));
  });

  it('edita pelo id e exclui sem desmarcar o dia', () => {
    const records = apply(emptyRecords(), save(run('r1')));
    const edited = apply(
      records,
      save(run('r1', { distanceMeters: 6000, kind: 'long', effort: 7 })),
    );
    expect(edited.cardioSessions).toEqual([
      run('r1', { distanceMeters: 6000, kind: 'long', effort: 7 }),
    ]);
    const removed = apply(edited, { type: 'deleteCardioSession', id: 'r1' });
    expect(removed.cardioSessions).toEqual([]);
    expect(removed.workouts).toEqual([{ date: today, trained: true }]);
    expect(() =>
      apply(removed, { type: 'deleteCardioSession', id: 'r1' }),
    ).toThrow('Corrida não encontrada.');
  });

  it('recusa datas futuras, tempo inválido e velocidades impossíveis', () => {
    expect(() =>
      apply(emptyRecords(), save(run('r', { date: '2026-12-05' }))),
    ).toThrow('Informe uma data válida até hoje.');
    expect(() =>
      apply(emptyRecords(), save(run('r', { durationSeconds: 0 }))),
    ).toThrow('Informe a distância e o tempo da corrida.');
    expect(() =>
      apply(
        emptyRecords(),
        save(run('r', { distanceMeters: 42000, durationSeconds: 600 })),
      ),
    ).toThrow('Confira distância e tempo');
  });

  it('a validação recusa valores fora do formato salvo', () => {
    const base = apply(emptyRecords(), save(run('r1')));
    const broken = (patch: Record<string, unknown>) => ({
      ...base,
      cardioSessions: [{ ...run('r1'), ...patch }],
    });
    expect(isLifeRecords(broken({ modality: 'cycling' }))).toBe(false);
    expect(isLifeRecords(broken({ distanceMeters: 5.5 }))).toBe(false);
    expect(isLifeRecords(broken({ durationSeconds: -1 }))).toBe(false);
    expect(isLifeRecords(broken({ kind: 'sprint' }))).toBe(false);
    expect(isLifeRecords(broken({ effort: 11 }))).toBe(false);
    expect(isLifeRecords(broken({ effort: 3 }))).toBe(true);
    expect(isLifeRecords(broken({ notes: '' }))).toBe(false);
  });

  it('pertence ao pilar Treinos e respeita a desativação do pilar', () => {
    expect(() =>
      assertPillarCommand({ disabledPillars: ['Treinos'] }, save(run('r1'))),
    ).toThrow();
    expect(() =>
      assertPillarCommand({ disabledPillars: [] }, save(run('r1'))),
    ).not.toThrow();
  });
});

describe('Armazenamento v12', () => {
  it('migra a v11 sem alterar os dados e aceita o ID do Strava', () => {
    const v11 = createInitialPlayerState();
    v11.records = apply(emptyRecords(), save(run('r1', { notes: 'Parque' })));
    expect(migratePlayerState(11, structuredClone(v11))).toEqual(v11);
    expect(migratePlayerState(11, { quebrado: true })).toBeNull();
    expect(
      isPlayerState({
        ...v11,
        records: apply(v11.records, save(run('r2', { stravaId: '123' }))),
      }),
    ).toBe(true);
  });

  it('recusa ID do Strava fora do formato ou repetido', () => {
    const broken = (patch: Record<string, unknown>) => ({
      ...emptyRecords(),
      cardioSessions: [{ ...run('r1'), ...patch }],
    });
    expect(isLifeRecords(broken({ stravaId: '' }))).toBe(false);
    expect(isLifeRecords(broken({ stravaId: '12a' }))).toBe(false);
    expect(isLifeRecords(broken({ stravaId: 123 }))).toBe(false);
    const records = apply(emptyRecords(), save(run('r1', { stravaId: '7' })));
    expect(() => apply(records, save(run('r2', { stravaId: '7' })))).toThrow();
  });
});

describe('Importação de corridas', () => {
  const imported = (id: string, date: string, overrides = {}) =>
    run(id, { date, stravaId: id.replace(/\D/g, ''), ...overrides });

  it('grava todas as corridas e marca cada dia como treinado de uma vez', () => {
    const before = apply(emptyRecords(), {
      type: 'saveWorkout',
      value: { date: '2026-12-01', trained: false },
    });
    const next = apply(before, {
      type: 'importCardioSessions',
      values: [
        imported('s1', '2026-12-01'),
        imported('s2', '2026-12-02'),
        imported('s3', '2026-12-02'),
      ],
    });
    expect(next.cardioSessions?.map((item) => item.stravaId)).toEqual([
      '1',
      '2',
      '3',
    ]);
    expect(next.workouts).toEqual([
      { date: '2026-12-01', trained: true },
      { date: '2026-12-02', trained: true },
    ]);
    expect(isLifeRecords(next)).toBe(true);
  });

  it('recusa o lote inteiro com corrida repetida, futura ou impossível', () => {
    const records = apply(emptyRecords(), {
      type: 'importCardioSessions',
      values: [imported('s1', '2026-12-01')],
    });
    const attempt = (values: CardioSession[]) => () =>
      apply(records, { type: 'importCardioSessions', values });
    expect(attempt([])).toThrow('Nenhuma corrida');
    expect(attempt([imported('s1', '2026-12-02')])).toThrow('já foram');
    expect(attempt([imported('s2', '2026-12-05')])).toThrow('data futura');
    expect(
      attempt([imported('s2', '2026-12-02', { durationSeconds: 60 })]),
    ).toThrow('velocidade');
    expect(records.cardioSessions).toHaveLength(1);
  });

  it('pertence ao pilar Treinos', () => {
    expect(() =>
      assertPillarCommand(
        { disabledPillars: ['Treinos'] },
        { type: 'importCardioSessions', values: [run('r1')] },
      ),
    ).toThrow();
  });
});

describe('Armazenamento v11', () => {
  it('migra a v10 sem alterar os dados e aceita corridas', () => {
    const v10 = createInitialPlayerState();
    v10.records = apply(emptyRecords(), {
      type: 'saveWorkout',
      value: { date: today, trained: true },
    });
    expect(migratePlayerState(10, structuredClone(v10))).toEqual(v10);
    expect(migratePlayerState(10, { quebrado: true })).toBeNull();
    expect(
      isPlayerState({ ...v10, records: apply(v10.records, save(run('r1'))) }),
    ).toBe(true);
  });
});
