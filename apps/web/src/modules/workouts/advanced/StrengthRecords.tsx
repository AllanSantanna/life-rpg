import { useId } from 'react';
import {
  ContextHelp,
  HelpHeading,
} from '../../../shared/components/ContextHelp';
import { plural } from '../../../shared/lib/plural';
import { displayDate } from '../../records/dates';
import { RecordCard } from '../RecordCard';
import { isRecentRecord, RECENT_RECORD_DAYS } from '../recentRecords';
import { number } from './calculations';
import { exerciseRecords, recordHighlights } from './progress';
import type { AdvancedWorkoutState } from './types';
import './progress.css';

const reps = (n: number) => plural(n, 'repetição', 'repetições');

/**
 * Aba Recordes da Musculação, em cartões no visual dos Recordes da Corrida
 * (RecordCard): destaques no topo e um cartão por exercício, de todo o
 * histórico. Somente leitura das sessões; separada de Meu Progresso porque
 * não depende do período.
 */
export function StrengthRecords({
  state,
  today,
}: {
  state: AdvancedWorkoutState;
  today: string;
}) {
  const id = useId();
  const records = exerciseRecords(state.sessions, today);
  const { heaviest, bestSession } = recordHighlights(
    records,
    state.sessions,
    today,
  );
  const recent = records.filter((r) => isRecentRecord(r.load.date, today));
  return (
    <div className="progress-overview">
      <section
        className="progress-section progress-records-section"
        aria-labelledby={`${id}-title`}
      >
        <HelpHeading
          as="h3"
          id={`${id}-title`}
          title="Recordes"
          help={
            <ContextHelp title="Recordes">
              <p>
                Os recordes mostram suas melhores marcas registradas em cada
                exercício. A maior carga corresponde ao maior peso utilizado,
                enquanto outras métricas podem considerar também as repetições.
              </p>
              <p>
                São séries reais (nada é estimado), do histórico completo,
                apenas séries válidas de sessões concluídas. No empate, vale a
                data mais antiga. Correções e exclusões recalculam os recordes,
                que não dão XP.
              </p>
            </ContextHelp>
          }
        />
        <p className="record-hint">
          Todo o histórico · maior carga registrada.
        </p>
        {records.length ? (
          <div className="record-cards">
            <ul className="record-cards__grid" aria-label="Destaques">
              <RecordCard
                primary
                title="Maior carga"
                icon="dumbbell"
                recent={isRecentRecord(heaviest?.date, today)}
                value={heaviest ? `${number(heaviest.weight)} kg` : undefined}
                meta={
                  heaviest
                    ? `${heaviest.exercise.name} · ${reps(heaviest.reps)} · ${displayDate(heaviest.date)}`
                    : 'Ainda sem série com carga adicional.'
                }
              />
              <RecordCard
                primary
                title="Melhor sessão"
                icon="flame"
                recent={isRecentRecord(bestSession?.date, today)}
                value={
                  bestSession ? `${number(bestSession.volume)} kg` : undefined
                }
                meta={
                  bestSession
                    ? `${bestSession.planName} · ${displayDate(bestSession.date)} · carga movimentada`
                    : 'Ainda sem sessão com carga movimentada.'
                }
              />
              <RecordCard
                primary
                title="Recordes recentes"
                icon="sparkle"
                value={`${recent.length} de ${records.length}`}
                meta={`${records.length === 1 ? 'exercício' : 'exercícios'} com recorde nos últimos ${RECENT_RECORD_DAYS} dias`}
              />
            </ul>
            <section
              className="record-cards__section"
              aria-labelledby={`${id}-exercises`}
            >
              <div>
                <h4 id={`${id}-exercises`}>Por exercício</h4>
                <p className="record-hint">
                  Maior carga de cada exercício, em ordem alfabética.
                </p>
              </div>
              <ul className="record-cards__grid">
                {records.map((r) => (
                  <RecordCard
                    key={r.exercise.id}
                    chip
                    titleAs="h5"
                    title={r.exercise.name}
                    icon="dumbbell"
                    recent={isRecentRecord(r.load.date, today)}
                    value={
                      <>
                        <span className="sr-only">
                          {r.unloaded ? 'Sem carga: ' : 'Maior carga: '}
                        </span>
                        {r.unloaded
                          ? reps(r.load.reps)
                          : `${number(r.load.weight)} kg`}
                      </>
                    }
                    meta={
                      <>
                        {r.unloaded ? 'Sem carga' : reps(r.load.reps)} ·{' '}
                        <time dateTime={r.load.date}>
                          {displayDate(r.load.date)}
                        </time>
                        {r.load.planName && ` · ${r.load.planName}`}
                      </>
                    }
                  >
                    <details className="progress-record__details">
                      <summary>Outras marcas</summary>
                      <dl>
                        <div>
                          <dt>Maior volume em uma série</dt>
                          <dd>
                            {r.records.setVolume
                              ? `${number(r.records.setVolume.volume)} kg·rep · ${displayDate(r.records.setVolume.date)}`
                              : '—'}
                          </dd>
                        </div>
                        <div>
                          <dt>Melhor sessão (volume)</dt>
                          <dd>
                            {r.records.bestSession
                              ? `${number(r.records.bestSession.volume)} kg·rep · ${displayDate(r.records.bestSession.date)}`
                              : '—'}
                          </dd>
                        </div>
                      </dl>
                      <h6>Mais repetições por carga</h6>
                      <ul>
                        {r.records.byLoad.map((b) => (
                          <li key={b.weight}>
                            <span>
                              {number(b.weight)} kg ·{' '}
                              <strong>{reps(b.reps)}</strong>
                            </span>
                            <time dateTime={b.date}>{displayDate(b.date)}</time>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </RecordCard>
                ))}
              </ul>
            </section>
            <p className="record-hint">
              “Recente” marca recordes dos últimos {RECENT_RECORD_DAYS} dias.
            </p>
          </div>
        ) : (
          <p className="record-empty">
            Seus recordes aparecerão após a primeira série válida em uma sessão
            concluída.
          </p>
        )}
      </section>
    </div>
  );
}
