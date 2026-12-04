import { planStart } from './startSession';
import { useEffect, useRef, useState } from 'react';
import { ActionButton } from '../../../shared/components/ActionButton';
import { StatusDialog } from '../../../shared/components/StatusDialog';
import { plural } from '../../../shared/lib/plural';
import type { SaveOutcome } from '../../records/types';
import { displayDate } from '../../records/dates';
import type { ImportReceipt } from './importing/receipt';
import { TextWorkoutImport } from './importing/TextWorkoutImport';
import { PlansPanel } from './PlansPanel';
import { SessionPanel } from './SessionPanel';
import { HistoryPanel } from './HistoryPanel';
import { StatisticsPanels } from './StatisticsPanels';
import { MyProgress } from './MyProgress';
import { StrengthRecords } from './StrengthRecords';
import type { AdvancedCommandHandler, AdvancedWorkoutState } from './types';
import { WorkoutTabs, type WorkoutTab } from '../WorkoutTabs';
const tabs = [
  { id: 'plans', label: 'Minhas fichas', short: 'Fichas', icon: 'dumbbell' },
  {
    id: 'session',
    label: 'Registrar treino',
    short: 'Registrar',
    icon: 'play',
  },
  { id: 'history', label: 'Histórico', short: 'Histórico', icon: 'history' },
  // Evolução e Volume do período; Recordes (todo o histórico) logo depois.
  {
    id: 'progress',
    label: 'Meu Progresso',
    short: 'Progresso',
    icon: 'chart',
  },
  { id: 'records', label: 'Recordes', short: 'Recordes', icon: 'trophy' },
  {
    id: 'muscles',
    label: 'Mapa muscular',
    short: 'Mapa muscular',
    icon: 'body',
  },
] as const satisfies readonly WorkoutTab<string>[];
type Tab = (typeof tabs)[number]['id'];
export function AdvancedWorkouts({
  state,
  today,
  onCommand,
  whenSaved,
  focus,
}: {
  state: AdvancedWorkoutState;
  today: string;
  onCommand: AdvancedCommandHandler;
  whenSaved?: () => Promise<SaveOutcome>;
  /** Sessão aberta pelas Ações rápidas; `nonce` repete a abertura. */
  focus?: { sessionId: string; nonce: number } | undefined;
}) {
  const activeSession = state.sessions.findLast(
    (s) => s.status === 'in_progress',
  );
  const [tab, setTab] = useState<Tab>(activeSession ? 'session' : 'plans');
  const [sessionId, setSessionId] = useState<string | null>(
    activeSession?.id ?? null,
  );
  const [importing, setImporting] = useState(false);
  const importButton = useRef<HTMLButtonElement>(null);
  // Fica no componente pai para sobreviver ao fechamento da importação.
  const [imported, setImported] = useState<ImportReceipt | null>(null);
  function open(id: string) {
    setSessionId(id);
    setTab('session');
  }
  function start(planId: string) {
    const { sessionId, command } = planStart(state, planId, today);
    if (!command || !onCommand(command)) open(sessionId);
  }
  // Abre a sessão escolhida nas Ações rápidas, mesmo com a página já aberta.
  const focusNonce = focus?.nonce;
  const focusId = focus?.sessionId;
  useEffect(() => {
    if (focusId === undefined) return;
    setImporting(false);
    setSessionId(focusId);
    setTab('session');
  }, [focusNonce, focusId]);
  return (
    <section
      className="panel record-section strength-workspace"
      aria-label="Ferramentas avançadas de musculação"
    >
      {importing ? (
        <TextWorkoutImport
          state={state}
          today={today}
          selectedId={sessionId}
          onCommand={onCommand}
          {...(whenSaved ? { whenSaved } : {})}
          onCancel={() => {
            setImporting(false);
            requestAnimationFrame(() => importButton.current?.focus());
          }}
          onSaved={(receipt) => {
            setImporting(false);
            open(receipt.sessionId);
            setImported(receipt);
          }}
        />
      ) : (
        <>
          <div className="strength-heading strength-toolbar">
            <ActionButton
              ref={importButton}
              icon="plus"
              onClick={() => setImporting(true)}
            >
              Importar treino
            </ActionButton>
          </div>
          <WorkoutTabs
            label="Musculação"
            tabs={tabs}
            active={tab}
            onChange={setTab}
          >
            {tab === 'plans' && (
              <PlansPanel
                today={today}
                state={state}
                onCommand={onCommand}
                onStart={start}
              />
            )}
            {tab === 'session' && (
              <SessionPanel
                state={state}
                today={today}
                selectedId={sessionId}
                onSelect={setSessionId}
                onCommand={onCommand}
                {...(whenSaved ? { whenSaved } : {})}
              />
            )}
            {tab === 'history' && (
              <HistoryPanel state={state} onCommand={onCommand} onOpen={open} />
            )}
            {tab === 'progress' && <MyProgress state={state} today={today} />}
            {tab === 'records' && (
              <StrengthRecords state={state} today={today} />
            )}
            {tab === 'muscles' && (
              <StatisticsPanels state={state} today={today} />
            )}
          </WorkoutTabs>
        </>
      )}
      {imported && (
        <StatusDialog
          tone="success"
          title="Treino importado!"
          message="O treino foi importado com sucesso."
          summary={[
            { label: 'Treino', value: imported.name },
            {
              label: 'Destino',
              value:
                imported.target === 'new'
                  ? 'Nova sessão'
                  : 'Sessão existente atualizada',
            },
            { label: 'Data', value: displayDate(imported.date) },
            {
              label: 'Exercícios importados',
              value: plural(imported.exercises, 'exercício', 'exercícios'),
            },
            {
              label: 'Séries importadas',
              value: plural(imported.sets, 'série', 'séries'),
            },
            ...(imported.pendingSets > 0
              ? [
                  {
                    label: 'Séries planejadas pendentes',
                    value: plural(imported.pendingSets, 'série', 'séries'),
                  },
                ]
              : []),
          ]}
          primary={{ label: 'OK', onClick: () => setImported(null) }}
          onClose={() => setImported(null)}
          returnFocus={() => importButton.current}
        >
          <p className="status-dialog__notice">
            {imported.status === 'completed'
              ? 'A sessão concluída foi atualizada e seus indicadores serão recalculados.'
              : 'A sessão está em andamento: confira e conclua em Registrar treino.'}
          </p>
        </StatusDialog>
      )}
    </section>
  );
}
