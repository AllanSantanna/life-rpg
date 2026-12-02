import { describe, expect, it } from 'vitest';
import {
  createInitialPlayerState,
  isPlayerState,
  migratePlayerState,
  type PlayerState,
} from '../../app/playerState';
import { projectCharacter } from '../profile/character';
import { blankGoal } from '../goals/templates';
import { shiftDate } from './dates';
import {
  assertPillarCommand,
  commandPillar,
  defaultPillarModules,
  enabledPillars,
  isPillarModules,
  setPillarEnabled,
} from './pillarModules';

const today = '2026-11-13';

/** 30 dias com os quatro pilares: equilíbrio suficiente para Mestre. */
function balanced(): PlayerState {
  const state = createInitialPlayerState();
  state.records.books = [{ id: 'b', title: 'Livro', totalPages: 1000 }];
  for (let i = 0; i < 30; i++) {
    const date = shiftDate(today, -i);
    state.records.workouts.push({ date, trained: true });
    state.records.sleep.push({ date, hours: 8 });
    state.records.readings.push({ id: `r${i}`, bookId: 'b', date, pages: 5 });
    state.records.movements.push({
      id: `m${i}`,
      date,
      amountCents: 100,
      kind: 'income',
      category: 'Outros',
      description: 'Registro',
    });
  }
  return state;
}
const disable = (
  state: PlayerState,
  ...pillars: PlayerState['modules']['disabledPillars']
): PlayerState => ({ ...state, modules: { disabledPillars: pillars } });

describe('modulação dos pilares: regras', () => {
  it('padrão com os quatro pilares ativos', () => {
    expect(defaultPillarModules()).toEqual({ disabledPillars: [] });
    expect(enabledPillars(defaultPillarModules())).toEqual([
      'Finanças',
      'Treinos',
      'Descanso',
      'Conhecimento',
    ]);
  });

  it('ativa e desativa em ordem estável e mantém ao menos um pilar ativo', () => {
    let modules = setPillarEnabled(defaultPillarModules(), 'Descanso', false);
    modules = setPillarEnabled(modules, 'Finanças', false);
    expect(modules.disabledPillars).toEqual(['Finanças', 'Descanso']);
    expect(setPillarEnabled(modules, 'Finanças', false)).toBe(modules);
    modules = setPillarEnabled(modules, 'Conhecimento', false);
    expect(() => setPillarEnabled(modules, 'Treinos', false)).toThrow(
      'Mantenha ao menos um pilar ativo.',
    );
    expect(setPillarEnabled(modules, 'Finanças', true).disabledPillars).toEqual(
      ['Descanso', 'Conhecimento'],
    );
  });

  it('valida o formato salvo', () => {
    expect(isPillarModules({ disabledPillars: ['Treinos'] })).toBe(true);
    for (const invalid of [
      null,
      [],
      {},
      { disabledPillars: ['Treinos', 'Treinos'] },
      { disabledPillars: ['Geral'] },
      { disabledPillars: ['Finanças', 'Treinos', 'Descanso', 'Conhecimento'] },
    ])
      expect(isPillarModules(invalid)).toBe(false);
  });

  it('recusa comandos de pilares desativados, mas não as cotações automáticas', () => {
    const modules = { disabledPillars: ['Finanças' as const] };
    expect(() =>
      assertPillarCommand(modules, {
        type: 'deleteMovement',
        id: 'x',
      }),
    ).toThrow(/Finanças está desativado/);
    expect(
      commandPillar({
        type: 'saveQuote',
        value: { priceCents: 1, updatedAt: 0, observedAt: 0 },
      }),
    ).toBeNull();
    expect(() =>
      assertPillarCommand(modules, {
        type: 'saveWorkout',
        value: { date: today, trained: true },
      }),
    ).not.toThrow();
    expect(commandPillar({ type: 'setSleepGoal', hours: 8 })).toBe('Descanso');
    expect(commandPillar({ type: 'deleteReading', id: 'r' })).toBe(
      'Conhecimento',
    );
  });
});

describe('modulação dos pilares: XP, Radar e classe', () => {
  it('com os quatro pilares ativos, o equilíbrio leva a Mestre', () => {
    const facts = projectCharacter(balanced(), today);
    expect(facts.classification.candidate).toBe('master');
  });

  it('pilar desativado não rende XP, não pontua no Radar e impede Mestre', () => {
    const all = projectCharacter(balanced(), today);
    const partial = projectCharacter(disable(balanced(), 'Finanças'), today);
    const xp = (facts: typeof all) =>
      (facts.progress.level - 1) * facts.progress.xpPerLevel +
      facts.progress.xp;
    // 80 XP por dia qualificado de Finanças, nos 30 dias.
    expect(xp(all) - xp(partial)).toBe(80 * 30);
    expect(partial.activities.some((a) => a.area === 'Finanças')).toBe(false);
    expect(partial.classification.candidate).not.toBe('master');
    expect(partial.classification.candidate).not.toBe('strategist');
    expect(partial.classification.candidate).not.toBeNull();
  });

  it('a classe só considera pilares ativos', () => {
    const state = createInitialPlayerState();
    for (let i = 0; i < 10; i++)
      state.records.workouts.push({
        date: shiftDate(today, -i),
        trained: true,
      });
    state.records.sleep.push({ date: today, hours: 8 });
    expect(projectCharacter(state, today).classification.candidate).toBe(
      'warrior',
    );
    expect(
      projectCharacter(disable(state, 'Treinos'), today).classification
        .candidate,
    ).toBe('guardian');
    // Sem atividade nos pilares ativos: sem classe definida.
    expect(
      projectCharacter(disable(state, 'Treinos', 'Descanso'), today)
        .classification.candidate,
    ).toBeNull();
  });

  it('quests de pilares desativados não rendem XP; reativar restaura tudo', () => {
    const state = createInitialPlayerState();
    state.goals.items = [
      {
        ...blankGoal(today),
        id: 'quest',
        title: 'Uma ação',
        pillar: 'Treinos',
        kind: 'completion',
        target: 1000,
        createdDate: today,
        deletedOn: null,
        pauses: [],
        revisions: [],
      },
    ];
    state.goals.updates = [
      { id: 'u', goalId: 'quest', date: today, value: 1000 },
    ];
    expect(projectCharacter(state, today).rewards.total).toBeGreaterThan(0);
    const off = disable(state, 'Treinos');
    expect(projectCharacter(off, today).rewards.total).toBe(0);
    // Os registros não são tocados: reativar devolve a mesma projeção.
    expect(off.goals).toBe(state.goals);
    expect(off.records).toBe(state.records);
    expect(
      projectCharacter({ ...off, modules: defaultPillarModules() }, today)
        .progress,
    ).toEqual(projectCharacter(state, today).progress);
  });
});

describe('modulação dos pilares: persistência', () => {
  it('v8 migra para v9 com os quatro pilares ativos, sem alterar os dados', () => {
    const v8: Record<string, unknown> = { ...balanced() };
    delete v8.modules;
    const migrated = migratePlayerState(8, structuredClone(v8));
    expect(migrated).not.toBeNull();
    expect(migrated!.modules).toEqual({ disabledPillars: [] });
    const { modules: _modules, ...rest } = migrated!;
    void _modules;
    expect(rest).toEqual(v8);
    expect(isPlayerState(migrated)).toBe(true);
  });

  it('estado v9 sem o campo ou com modulação inválida é rejeitado', () => {
    const state: Record<string, unknown> = { ...createInitialPlayerState() };
    expect(isPlayerState(state)).toBe(true);
    expect(
      isPlayerState({
        ...state,
        modules: {
          disabledPillars: ['Finanças', 'Treinos', 'Descanso', 'Conhecimento'],
        },
      }),
    ).toBe(false);
    delete state.modules;
    expect(isPlayerState(state)).toBe(false);
  });
});
