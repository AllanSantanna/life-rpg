import { areas } from '../evolution/scoring';
import type { MissionCategory } from '../missions/types';
import type { RecordCommand } from './types';

/**
 * Modulação do app: o jogador escolhe quais pilares usa. Um pilar desativado
 * fica apagado na interface, não aceita novos registros e deixa de contar para
 * XP, Radar, atributos e classe. Os registros existentes nunca são apagados:
 * reativar o pilar devolve tudo às projeções, sem recompensa extra.
 *
 * Somente a lista de desativados é persistida (`PlayerState.modules`), para
 * que estados migrados recebam o padrão "todos ativos" sem ambiguidade.
 */
export interface PillarModules {
  disabledPillars: MissionCategory[];
}

export const defaultPillarModules = (): PillarModules => ({
  disabledPillars: [],
});

/** Lista única, só com pilares conhecidos e ao menos um pilar ativo. */
export function isPillarModules(value: unknown): value is PillarModules {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return false;
  const disabled = (value as Record<string, unknown>).disabledPillars;
  return (
    Array.isArray(disabled) &&
    disabled.length < areas.length &&
    disabled.every((item) => areas.some((area) => area === item)) &&
    new Set(disabled).size === disabled.length
  );
}

export function enabledPillars(
  modules: PillarModules,
): readonly MissionCategory[] {
  return areas.filter((area) => !modules.disabledPillars.includes(area));
}

export function isPillarEnabled(
  modules: PillarModules,
  pillar: MissionCategory,
) {
  return !modules.disabledPillars.includes(pillar);
}

/** Todos os pilares ativos: única configuração em que a classe Mestre é possível. */
export function allPillarsEnabled(modules: PillarModules) {
  return modules.disabledPillars.length === 0;
}

/** Ativa ou desativa um pilar; recusa desativar o último pilar ativo. */
export function setPillarEnabled(
  modules: PillarModules,
  pillar: MissionCategory,
  enabled: boolean,
): PillarModules {
  if (isPillarEnabled(modules, pillar) === enabled) return modules;
  if (!enabled && enabledPillars(modules).length <= 1)
    throw new Error('Mantenha ao menos um pilar ativo.');
  const disabled = enabled
    ? modules.disabledPillars.filter((item) => item !== pillar)
    : [...modules.disabledPillars, pillar];
  // Ordem estável do catálogo, independente da ordem dos cliques.
  return { disabledPillars: areas.filter((area) => disabled.includes(area)) };
}

/**
 * Pilar afetado por um comando de registro. Cotações são cache de consulta
 * pública (gravadas automaticamente), não uso do pilar: retornam `null`.
 */
export function commandPillar(command: RecordCommand): MissionCategory | null {
  switch (command.type) {
    case 'saveQuote':
    case 'saveUsdQuote':
    case 'saveMarketQuote':
      return null;
    case 'advancedWorkout':
    case 'saveWorkout':
    case 'deleteWorkout':
    case 'saveCardioSession':
    case 'importCardioSessions':
    case 'deleteCardioSession':
      return 'Treinos';
    case 'saveSleep':
    case 'deleteSleep':
    case 'setSleepGoal':
      return 'Descanso';
    case 'saveBook':
    case 'deleteBook':
    case 'saveReading':
    case 'deleteReading':
    case 'finishBook':
    case 'saveStudySession':
    case 'deleteStudySession':
    case 'importPastReads':
    case 'deletePastRead':
      return 'Conhecimento';
    case 'deleteAccount':
    case 'resetFinances':
    case 'saveAccount':
    case 'saveTransfer':
    case 'deleteTransfer':
    case 'saveValuation':
    case 'deleteValuation':
    case 'saveMovement':
    case 'deleteMovement':
    case 'saveRecurrence':
    case 'confirmRecurrence':
    case 'setRecurrenceStatus':
    case 'skipRecurrence':
    case 'deleteRecurrence':
    case 'setBudget':
    case 'removeBudget':
    case 'saveInvestment':
    case 'deleteInvestment':
    case 'saveInvestmentEntry':
    case 'convertToInitialPosition':
    case 'deleteInvestmentEntry':
      return 'Finanças';
    default: {
      // Um comando novo precisa declarar seu pilar aqui.
      const unknown: never = command;
      return unknown;
    }
  }
}

/** Bloqueio central: nenhum ponto de entrada grava em um pilar desativado. */
export function assertPillarCommand(
  modules: PillarModules,
  command: RecordCommand,
) {
  const pillar = commandPillar(command);
  if (pillar && !isPillarEnabled(modules, pillar))
    throw new Error(
      `O pilar ${pillar} está desativado. Ative-o em Configurações › Pilares para registrar.`,
    );
}
