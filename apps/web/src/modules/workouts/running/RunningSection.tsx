import { useState } from 'react';
import { ActionButton } from '../../../shared/components/ActionButton';
import { ActionMenu } from '../../../shared/components/ActionMenu';
import { ConfirmAction } from '../../../shared/components/ConfirmAction';
import { FormDialog } from '../../../shared/components/FormDialog';
import { plural } from '../../../shared/lib/plural';
import { displayDate } from '../../records/dates';
import { Empty, Summary } from '../../records/RecordUI';
import type { RecordCommand } from '../../records/types';
import {
  describeRun,
  formatClock,
  formatDistance,
  formatPace,
  paceSecondsPerKm,
  RUN_HISTORY_PAGE,
  runHistory,
  weeklyRunSummary,
} from './calculations';
import { RunForm } from './RunForm';
import { runKindLabels, type CardioSession } from './types';

/**
 * Seção própria da Corrida em Treinos: resumo dos últimos 7 dias, registro
 * numa janela e histórico com correção e exclusão confirmada.
 */
export function RunningSection({
  sessions,
  today,
  run,
}: {
  sessions: readonly CardioSession[];
  today: string;
  run: (command: RecordCommand) => string | null;
}) {
  // `undefined`: fechado; `null`: nova corrida; texto: corrigir a corrida.
  const [form, setForm] = useState<string | null | undefined>(undefined);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [shown, setShown] = useState(RUN_HISTORY_PAGE);
  const history = runHistory(sessions);
  const week = weeklyRunSummary(sessions, today);
  const editing =
    typeof form === 'string'
      ? sessions.find((item) => item.id === form)
      : undefined;
  const close = () => setForm(undefined);
  return (
    <section className="running-section" aria-label="Corrida">
      <Summary
        values={[
          {
            label: 'Distância · 7 dias',
            value: formatDistance(week.distanceMeters),
          },
          {
            label: 'Corridas · 7 dias',
            value: plural(week.count, 'corrida', 'corridas'),
          },
          {
            label: 'Tempo · 7 dias',
            value: week.durationSeconds
              ? formatClock(week.durationSeconds)
              : '0:00',
          },
          {
            label: 'Ritmo médio · 7 dias',
            value: formatPace(week.paceSecondsPerKm) || 'Sem corridas',
          },
        ]}
      />
      <div
        className="running-section__actions"
        role="group"
        aria-label="Registrar corrida"
      >
        <ActionButton icon="footprints" onClick={() => setForm(null)}>
          Registrar corrida
        </ActionButton>
      </div>
      <section
        className="panel record-section"
        aria-label="Histórico de corridas"
      >
        <h2>Histórico de corridas</h2>
        {history.length ? (
          <ul className="record-list run-list">
            {history.slice(0, shown).map((item) => {
              const label = describeRun(item);
              return (
                <li key={item.id}>
                  <div>
                    <strong>
                      {formatDistance(item.distanceMeters)} ·{' '}
                      {formatClock(item.durationSeconds)}
                    </strong>
                    <p>
                      {displayDate(item.date)} ·{' '}
                      {formatPace(paceSecondsPerKm(item))}
                      {item.kind ? ` · ${runKindLabels[item.kind]}` : ''}
                      {item.effort ? ` · esforço ${item.effort}/10` : ''}
                    </p>
                    {item.notes && (
                      <details className="book-row__notes">
                        <summary>Observações</summary>
                        <p>{item.notes}</p>
                      </details>
                    )}
                  </div>
                  {confirming === item.id ? (
                    <ConfirmAction
                      startOpen
                      label="Excluir"
                      ariaLabel={`Excluir ${label}`}
                      detail={`A ${label} será excluída. O dia continua marcado como treinado; desmarque no calendário se precisar.`}
                      onConfirm={() =>
                        run({ type: 'deleteCardioSession', id: item.id })
                      }
                      onClose={() => setConfirming(null)}
                    />
                  ) : (
                    <ActionMenu
                      label="Ações"
                      accessibleLabel={`Ações da ${label}`}
                      items={[
                        {
                          id: 'edit',
                          label: 'Editar',
                          accessibleLabel: `Editar ${label}`,
                          icon: 'edit',
                          onSelect: () => setForm(item.id),
                        },
                        {
                          id: 'delete',
                          label: 'Excluir',
                          accessibleLabel: `Excluir ${label}`,
                          icon: 'trash',
                          onSelect: () => setConfirming(item.id),
                        },
                      ]}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>Registre sua primeira corrida para ver o histórico.</Empty>
        )}
        {history.length > shown && (
          <button
            type="button"
            className="text-action"
            onClick={() => setShown((value) => value + RUN_HISTORY_PAGE)}
          >
            Mostrar mais corridas
          </button>
        )}
      </section>
      {form !== undefined && (
        <FormDialog
          key={form ?? 'nova'}
          title={editing ? 'Corrigir corrida' : 'Registrar corrida'}
          onClose={close}
        >
          <RunForm
            session={editing}
            today={today}
            run={run}
            onSaved={close}
            onCancel={close}
          />
        </FormDialog>
      )}
    </section>
  );
}
