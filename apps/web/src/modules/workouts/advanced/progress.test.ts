import { describe, expect, it } from 'vitest';
import {
  personalRecords,
  volumeForDays,
  type TrainingPeriod,
} from './calculations';
import {
  compareProgress,
  exerciseRecords,
  loadPoints,
  recordHighlights,
  topSet,
  trainedExercises,
  volumeSummary,
} from './progress';
import { testSession, testSet } from './testFixtures';
import type { WorkoutSession } from './types';

/** Dados sintéticos; hoje é 13/11/2026. */
const today = '2026-11-13';
const session = (
  id: string,
  date: string,
  sets = [testSet(`${id}-s`)],
  exerciseId = 'bench',
) => testSession(id, date, sets, exerciseId);
const compare = (
  sessions: WorkoutSession[],
  period: TrainingPeriod = 'month',
) => compareProgress(sessions, 'bench', today, period);

describe('Evolução: Antes × Agora', () => {
  it('usa a série mais pesada; no empate, a de mais repetições', () => {
    expect(
      topSet([
        { weight: 50, reps: 10 },
        { weight: 60, reps: 6 },
        { weight: 60, reps: 8 },
      ]),
    ).toEqual({ weight: 60, reps: 8 });
    expect(topSet([])).toBeNull();
  });

  it('progressão de carga com as mesmas repetições', () => {
    const result = compare([
      session('a', '2026-11-01', [testSet('a1', 50, 10)]),
      session('b', '2026-11-12', [testSet('b1', 60, 10)]),
    ]);
    expect(result).toMatchObject({
      status: 'improved',
      before: { weight: 50, reps: 10, date: '2026-11-01' },
      now: { weight: 60, reps: 10, date: '2026-11-12' },
      delta: { kind: 'load', value: 10 },
    });
  });

  it('redução de carga é identificada como redução, sem outro juízo', () => {
    expect(
      compare([
        session('a', '2026-11-01', [testSet('a1', 60, 10)]),
        session('b', '2026-11-12', [testSet('b1', 55, 10)]),
      ]),
    ).toMatchObject({ status: 'reduced', delta: { kind: 'load', value: -5 } });
  });

  it('mesma carga compara repetições', () => {
    expect(
      compare([
        session('a', '2026-11-01', [testSet('a1', 50, 8)]),
        session('b', '2026-11-12', [testSet('b1', 50, 11)]),
      ]),
    ).toMatchObject({ status: 'improved', delta: { kind: 'reps', value: 3 } });
  });

  it('repetições na mesma faixa (até ±2) permitem comparar a carga', () => {
    expect(
      compare([
        session('a', '2026-11-01', [testSet('a1', 50, 10)]),
        session('b', '2026-11-12', [testSet('b1', 55, 8)]),
      ]),
    ).toMatchObject({ status: 'improved', delta: { kind: 'load', value: 5 } });
  });

  it('não conclui nada com repetições muito diferentes', () => {
    // Mais carga com bem menos repetições: não é declarado como mais força.
    expect(
      compare([
        session('a', '2026-11-01', [testSet('a1', 50, 12)]),
        session('b', '2026-11-12', [testSet('b1', 70, 3)]),
      ]),
    ).toMatchObject({ status: 'not-comparable', delta: null });
    // Menos carga com muito mais repetições também não vira “piora”.
    expect(
      compare([
        session('a', '2026-11-01', [testSet('a1', 70, 3)]),
        session('b', '2026-11-12', [testSet('b1', 50, 12)]),
      ]),
    ).toMatchObject({ status: 'not-comparable', delta: null });
  });

  it('mais carga e mais repetições é progresso mesmo fora da faixa', () => {
    expect(
      compare([
        session('a', '2026-11-01', [testSet('a1', 50, 6)]),
        session('b', '2026-11-12', [testSet('b1', 52.5, 12)]),
      ]),
    ).toMatchObject({
      status: 'improved',
      delta: { kind: 'load', value: 2.5 },
    });
  });

  it('marca igual não mostra diferença', () => {
    expect(
      compare([
        session('a', '2026-11-01', [testSet('a1', 50, 10)]),
        session('b', '2026-11-12', [testSet('b1', 50, 10)]),
      ]),
    ).toMatchObject({ status: 'same', delta: null });
  });

  it('um único registro ou nenhum: sem comparação inventada', () => {
    expect(compare([session('a', '2026-11-01')])).toMatchObject({
      status: 'insufficient',
      now: { weight: 20, reps: 10 },
    });
    expect(compare([])).toEqual({ status: 'empty' });
    // Fora do período escolhido.
    expect(compare([session('a', '2026-11-01')], 'week')).toEqual({
      status: 'empty',
    });
  });

  it('ignora aquecimento, séries não concluídas e sessões em andamento', () => {
    const progress = session('b', '2026-11-12', [
      testSet('b0', 100, 10, 'warmup'),
      { ...testSet('b1', 90, 10), completed: false },
      testSet('b2', 60, 10),
    ]);
    const running = {
      ...session('c', today, [testSet('c1', 200, 10)]),
      status: 'in_progress' as const,
    };
    expect(
      compare([
        session('a', '2026-11-01', [testSet('a1', 50, 10)]),
        progress,
        running,
      ]),
    ).toMatchObject({ status: 'improved', now: { weight: 60, reps: 10 } });
  });

  it('o gráfico usa as datas e cargas reais de cada sessão', () => {
    expect(
      loadPoints(
        [
          session('b', '2026-11-12', [testSet('b1', 62.5, 8)]),
          session('a', '2026-11-01', [testSet('a1', 50, 10)]),
        ],
        'bench',
        today,
        'month',
      ),
    ).toEqual([
      { id: 'a', date: '2026-11-01', name: 'Treino A', value: 50 },
      { id: 'b', date: '2026-11-12', name: 'Treino A', value: 62.5 },
    ]);
  });

  it('lista só exercícios treinados, do mais recente', () => {
    expect(
      trainedExercises(
        [
          session('a', '2026-11-01', undefined, 'squat'),
          session('b', '2026-11-12', undefined, 'bench'),
          session('c', '2026-11-10', [testSet('w', 20, 10, 'warmup')], 'row'),
        ],
        today,
      ).map((e) => e.id),
    ).toEqual(['bench', 'squat']);
  });
});

describe('Recordes', () => {
  it('maior carga com repetições, data e treino de origem, por exercício', () => {
    const sessions = [
      {
        ...session('a', '2026-10-01', [testSet('a1', 70, 8)]),
        planName: 'Treino Peito',
      },
      session('b', '2026-11-12', [testSet('b1', 65, 10)]),
      session('c', '2026-11-05', [testSet('c1', 100, 6)], 'squat'),
    ];
    const list = exerciseRecords(sessions, today);
    expect(list.map((r) => r.exercise.name)).toEqual([
      'Agachamento livre',
      'Supino reto',
    ]);
    expect(list[1]!.load).toEqual({
      weight: 70,
      reps: 8,
      date: '2026-10-01',
      planName: 'Treino Peito',
    });
    expect(list[1]!.unloaded).toBe(false);
  });

  it('empate de carga mantém a marca mais antiga, como antes', () => {
    const list = exerciseRecords(
      [
        session('a', '2026-11-01', [testSet('a1', 80, 5)]),
        session('b', '2026-11-10', [testSet('b1', 80, 8)]),
      ],
      today,
    );
    expect(list[0]!.load).toMatchObject({
      weight: 80,
      reps: 5,
      date: '2026-11-01',
    });
    // Mais repetições com a mesma carga continuam nos detalhes.
    expect(list[0]!.records.byLoad[0]).toMatchObject({ weight: 80, reps: 8 });
  });

  it('exercício sem carga (0 kg) mostra repetições, não “0 kg” como recorde', () => {
    const [record] = exerciseRecords(
      [
        session('a', '2026-11-01', [testSet('a1', 0, 12)], 'row'),
        session('b', '2026-11-05', [testSet('b1', 0, 15)], 'row'),
      ],
      today,
    );
    expect(record).toMatchObject({
      unloaded: true,
      load: { weight: 0, reps: 15, date: '2026-11-05' },
    });
  });

  it('reflete edição e exclusão porque relê as sessões', () => {
    const before = [
      session('a', '2026-11-01', [testSet('a1', 50, 10)]),
      session('b', '2026-11-10', [testSet('b1', 90, 5)]),
    ];
    expect(exerciseRecords(before, today)[0]!.load.weight).toBe(90);
    const edited = [
      before[0]!,
      session('b', '2026-11-10', [testSet('b1', 40, 5)]),
    ];
    expect(exerciseRecords(edited, today)[0]!.load.weight).toBe(50);
    expect(exerciseRecords([before[0]!], today)[0]!.load.weight).toBe(50);
    expect(exerciseRecords([], today)).toEqual([]);
  });

  it('destaques: maior carga entre exercícios e sessão com mais carga movimentada', () => {
    const sessions = [
      {
        ...session(
          'a',
          '2026-10-01',
          [testSet('a1', 100, 5), testSet('a2', 100, 5)],
          'squat',
        ),
        planName: 'Treino Pernas',
      },
      // Mesma carga máxima depois: o destaque continua sendo o mais antigo.
      session('b', '2026-11-10', [testSet('b1', 100, 3)]),
      session('c', '2026-11-12', [testSet('c1', 0, 20)], 'row'),
    ];
    const highlights = recordHighlights(
      exerciseRecords(sessions, today),
      sessions,
      today,
    );
    expect(highlights.heaviest).toMatchObject({
      weight: 100,
      reps: 5,
      date: '2026-10-01',
      planName: 'Treino Pernas',
      exercise: { id: 'squat' },
    });
    // 100×5 + 100×5; o 0 kg conta como série, mas não soma carga.
    expect(highlights.bestSession).toEqual({
      volume: 1000,
      date: '2026-10-01',
      planName: 'Treino Pernas',
    });
  });

  it('destaques vazios sem carga registrada; aquecimento e sessões abertas ficam fora', () => {
    const sessions = [
      session('a', '2026-11-01', [testSet('a1', 0, 15)], 'row'),
      session('b', '2026-11-02', [testSet('b1', 80, 10, 'warmup')]),
      {
        ...session('c', '2026-11-03', [testSet('c1', 90, 10)]),
        status: 'in_progress' as const,
      },
    ];
    expect(
      recordHighlights(exerciseRecords(sessions, today), sessions, today),
    ).toEqual({ heaviest: null, bestSession: null });
    expect(recordHighlights([], [], today)).toEqual({
      heaviest: null,
      bestSession: null,
    });
  });

  it('preserva os recordes secundários existentes sem estimativas', () => {
    const sessions = [session('a', '2026-11-01', [testSet('a1', 50, 10)])];
    const [record] = exerciseRecords(sessions, today);
    expect(record!.records).toEqual(personalRecords(sessions, 'bench', today));
    expect(Object.keys(record!.records).sort()).toEqual([
      'bestSession',
      'byLoad',
      'load',
      'setVolume',
    ]);
  });
});

describe('Volume de treino', () => {
  const sessions = [
    session('a', '2026-11-12', [
      testSet('a0', 20, 10, 'warmup'),
      testSet('a1', 50, 10),
      testSet('a2', 50, 8),
      { ...testSet('a3', 50, 10), completed: false },
    ]),
    session('b', '2026-11-01', [testSet('b1', 0, 15)], 'row'),
    session('c', '2026-09-01', [testSet('c1', 100, 10)]),
  ];

  it('conta só séries válidas concluídas e soma carga × repetições delas', () => {
    const month = volumeSummary(sessions, today, 'month');
    expect(month.validSets).toBe(3);
    // 50×10 + 50×8 + 0×15; aquecimento e série não concluída ficam fora.
    expect(month.load).toBe(900);
    expect(month.sessions.map((s) => s.id)).toEqual(['b', 'a']);
  });

  it('respeita o período e mantém o cálculo de volume anterior', () => {
    const week = volumeSummary(sessions, today, 'week');
    expect(week).toMatchObject({ validSets: 2, load: 900 });
    for (const period of ['week', 'month', 'quarter'] as const)
      expect(volumeSummary(sessions, today, period).load).toBe(
        volumeForDays(
          sessions,
          today,
          { week: 7, month: 30, quarter: 90 }[period],
        ),
      );
    expect(volumeSummary(sessions, today, 'quarter').validSets).toBe(4);
  });

  it('histórico vazio e sessão em andamento não contam', () => {
    expect(volumeSummary([], today, 'month')).toEqual({
      sessions: [],
      validSets: 0,
      load: 0,
    });
    const running = { ...sessions[0]!, status: 'in_progress' as const };
    expect(volumeSummary([running], today, 'month').validSets).toBe(0);
  });
});
