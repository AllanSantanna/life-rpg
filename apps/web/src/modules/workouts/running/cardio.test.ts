import { describe, expect, it } from 'vitest';
import {
  aerobicLoad,
  aerobicRecovery,
  cardioTone,
  fitnessEstimate,
  formatVdot,
  oxygenCost,
  sustainableFraction,
  vdot,
} from './cardio';
import type { CardioSession } from './types';

const today = '2026-12-04';
const race = (
  id: string,
  patch: Partial<CardioSession> = {},
): CardioSession => ({
  id,
  date: today,
  modality: 'running',
  distanceMeters: 5000,
  durationSeconds: 25 * 60,
  ...patch,
});
/** Fim do dia civil local, onde a carga de uma corrida sem horário começa. */
const endOf = (year: number, month: number, day: number) =>
  new Date(year, month - 1, day + 1).getTime();
const HOUR = 3_600_000;

describe('Mapa cardiorrespiratório: faixas', () => {
  it('usa as mesmas faixas da Recuperação do mapa muscular', () => {
    expect(cardioTone(null)).toBe('unknown');
    expect(cardioTone(100)).toBe('ready');
    expect(cardioTone(90)).toBe('ready');
    expect(cardioTone(89)).toBe('recovering');
    expect(cardioTone(70)).toBe('recovering');
    expect(cardioTone(69)).toBe('tired');
    expect(cardioTone(50)).toBe('tired');
    expect(cardioTone(49)).toBe('fatigued');
    expect(cardioTone(0)).toBe('fatigued');
  });
});

describe('Mapa cardiorrespiratório: VDOT (Daniels e Gilbert)', () => {
  it('reproduz as equações de custo de oxigênio e fração sustentável', () => {
    expect(oxygenCost(200)).toBeCloseTo(36.0116, 4);
    expect(sustainableFraction(25)).toBeCloseTo(0.94, 3);
  });

  it('estima 38,3 para 5 km em 25:00', () => {
    const value = vdot(race('a'))!;
    expect(value).toBeCloseTo(38.3, 1);
    expect(formatVdot(value)).toBe('38,3');
  });

  it('considera todas as corridas dentro da faixa do método, com ou sem tipo', () => {
    const value = vdot(race('a'));
    // Registros antigos com tipo valem como os demais.
    expect(vdot(race('a', { kind: 'easy' }))).toBe(value);
    expect(vdot(race('a', { kind: 'race' }))).toBe(value);
    expect(
      vdot(race('a', { distanceMeters: 1400, durationSeconds: 300 })),
    ).toBeNull();
    expect(
      vdot(race('a', { distanceMeters: 1500, durationSeconds: 180 })),
    ).toBeNull();
    expect(
      vdot(race('a', { distanceMeters: 42195, durationSeconds: 301 * 60 })),
    ).toBeNull();
    expect(
      vdot(race('a', { distanceMeters: 1500, durationSeconds: 6 * 60 })),
    ).not.toBeNull();
  });
});

describe('Mapa cardiorrespiratório: condicionamento', () => {
  it('fica indeterminado sem corrida dentro da faixa do método', () => {
    expect(
      fitnessEstimate([race('a', { distanceMeters: 1000 })], today),
    ).toMatchObject({ best: null, current: null, percent: null, runs: 0 });
  });

  it('compara a melhor corrida dos últimos 90 dias com o melhor histórico', () => {
    const old = race('old', { date: '2026-06-01', durationSeconds: 22 * 60 });
    const recent = race('recent', { date: '2026-11-20' });
    const result = fitnessEstimate([recent, old], today);
    expect(result.best?.session.id).toBe('old');
    expect(result.current?.session.id).toBe('recent');
    expect(result.runs).toBe(2);
    expect(result.percent).toBe(Math.round((100 * vdot(recent)!) / vdot(old)!));
    expect(result.percent).toBeLessThan(90);
  });

  it('mostra só o histórico quando a última corrida tem mais de 90 dias', () => {
    const result = fitnessEstimate(
      [race('old', { date: '2026-09-05' })],
      today,
    );
    expect(result.best?.session.id).toBe('old');
    expect(result.current).toBeNull();
    expect(result.percent).toBeNull();
    expect(
      fitnessEstimate([race('edge', { date: '2026-09-06' })], today).percent,
    ).toBe(100);
  });

  it('ignora corridas com data futura', () => {
    expect(
      fitnessEstimate([race('next', { date: '2026-12-05' })], today).runs,
    ).toBe(0);
  });
});

describe('Mapa cardiorrespiratório: recuperação aeróbica', () => {
  it('usa esforço × minutos, com esforço 5 quando não informado', () => {
    expect(aerobicLoad(race('a', { effort: 8, durationSeconds: 1800 }))).toBe(
      240,
    );
    expect(aerobicLoad(race('a', { durationSeconds: 1800 }))).toBe(150);
  });

  it('fica indeterminada sem corridas nos últimos 14 dias', () => {
    const result = aerobicRecovery(
      [race('a', { date: '2026-11-20' })],
      today,
      endOf(2026, 12, 4),
    );
    expect(result).toMatchObject({ percent: null, runs: 0, residual: 0 });
  });

  it('conta do fim do dia e reduz a carga pela metade a cada 48 horas', () => {
    const session = race('a', { kind: 'easy', durationSeconds: 1800 });
    const fresh = aerobicRecovery([session], today, endOf(2026, 12, 4));
    expect(fresh).toMatchObject({ residual: 150, runs: 1, assumedEffort: 1 });
    expect(fresh.percent).toBe(61);
    // Antes do fim do dia a carga não aumenta além da inicial.
    expect(
      aerobicRecovery([session], today, endOf(2026, 12, 4) - 6 * HOUR).residual,
    ).toBe(150);
    const later = aerobicRecovery(
      [session],
      '2026-12-06',
      endOf(2026, 12, 4) + 48 * HOUR,
    );
    expect(later.residual).toBeCloseTo(75, 6);
    expect(later.percent).toBe(78);
  });

  it('soma as corridas e limita o índice a 99%', () => {
    const now = endOf(2026, 12, 4);
    const heavy = aerobicRecovery(
      [
        race('a', { effort: 9, durationSeconds: 3600 }),
        race('b', { effort: 7, durationSeconds: 3600, date: '2026-12-03' }),
      ],
      today,
      now,
    );
    expect(heavy.runs).toBe(2);
    expect(heavy.assumedEffort).toBe(0);
    expect(heavy.percent).toBeLessThan(50);
    const light = aerobicRecovery(
      [race('c', { effort: 1, durationSeconds: 600, date: '2026-11-21' })],
      today,
      now,
    );
    expect(light.percent).toBe(99);
  });
});
