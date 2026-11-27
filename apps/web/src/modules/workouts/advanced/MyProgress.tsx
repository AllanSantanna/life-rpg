import { useId, useState } from 'react';
import {
  ContextHelp,
  HelpHeading,
} from '../../../shared/components/ContextHelp';
import { CustomSelect } from '../../../shared/components/CustomSelect';
import { Disclosure } from '../../../shared/components/Disclosure';
import { Icon } from '../../../shared/components/Icon';
import { plural } from '../../../shared/lib/plural';
import { displayDate } from '../../records/dates';
import {
  exerciseHistory,
  exerciseVolume,
  number,
  periodDays,
  sessionVolume,
  type TrainingPeriod,
} from './calculations';
import { PeriodControl } from './Controls';
import { ProgressChart } from './ProgressChart';
import {
  compareProgress,
  exerciseRecords,
  loadPoints,
  REP_RANGE_TOLERANCE,
  trainedExercises,
  volumeSummary,
  type Comparison,
  type TopSet,
} from './progress';
import type { AdvancedWorkoutState } from './types';
import { VolumeChart } from './VolumeChart';
import './progress.css';

const reps = (n: number) => plural(n, 'repetição', 'repetições');
const signed = (n: number) => (n > 0 ? `+${number(n)}` : `−${number(-n)}`);

/**
 * Meu Progresso: Evolução, Recordes e Volume de treino numa única aba. Mostra
 * primeiro a informação principal; explicações ficam nos “?” (ContextHelp) e
 * indicadores avançados, em áreas recolhidas. Somente leitura das sessões.
 */
export function MyProgress({
  state,
  today,
}: {
  state: AdvancedWorkoutState;
  today: string;
}) {
  const [period, setPeriod] = useState<TrainingPeriod>('month');
  const days = periodDays[period];
  return (
    <div className="progress-overview">
      <div className="strength-period">
        <PeriodControl value={period} onChange={setPeriod} />
        <p className="record-hint">
          Evolução e volume: últimos {days} dias, incluindo hoje.
        </p>
      </div>
      <EvolutionSection state={state} today={today} period={period} />
      <RecordsSection state={state} today={today} />
      <VolumeSection state={state} today={today} period={period} />
    </div>
  );
}

function EvolutionSection({
  state,
  today,
  period,
}: {
  state: AdvancedWorkoutState;
  today: string;
  period: TrainingPeriod;
}) {
  const id = useId();
  const exercises = trainedExercises(state.sessions, today);
  const [chosen, setChosen] = useState<string | null>(null);
  const exerciseId =
    chosen && exercises.some((e) => e.id === chosen)
      ? chosen
      : exercises[0]?.id;
  const comparison = exerciseId
    ? compareProgress(state.sessions, exerciseId, today, period)
    : null;
  const points = exerciseId
    ? loadPoints(state.sessions, exerciseId, today, period)
    : [];
  return (
    <section className="progress-section" aria-labelledby={`${id}-title`}>
      <HelpHeading
        as="h3"
        id={`${id}-title`}
        title="Evolução"
        help={
          <ContextHelp title="Evolução">
            <p>
              A evolução compara seus resultados no mesmo exercício ao longo do
              tempo. Para avaliar o progresso, consideramos a carga e as
              repetições registradas.
            </p>
            <p>
              Antes e Agora usam a série mais pesada da primeira e da última
              sessão do período. A diferença de carga só aparece quando as
              repetições são parecidas (até {REP_RANGE_TOLERANCE} de diferença)
              ou quando uma marca supera a outra nos dois. Com a mesma carga,
              comparamos as repetições.
            </p>
            <p>
              Contam apenas séries válidas concluídas; aquecimento fica de fora.
            </p>
          </ContextHelp>
        }
      />
      {exerciseId && comparison ? (
        <>
          <CustomSelect
            label="Exercício"
            value={exerciseId}
            options={exercises.map((e) => ({ value: e.id, label: e.name }))}
            onChange={setChosen}
          />
          <ComparisonView comparison={comparison} />
          {/* Com um registro só, o cartão “Agora” já mostra o valor. */}
          {points.length > 1 && (
            <ProgressChart
              points={points}
              label="Maior carga por sessão"
              unit="kg"
            />
          )}
          <OtherIndicators
            key={exerciseId}
            state={state}
            today={today}
            period={period}
            exerciseId={exerciseId}
          />
        </>
      ) : (
        <p className="record-empty">
          Conclua um treino com séries válidas para acompanhar sua evolução.
        </p>
      )}
    </section>
  );
}

function SetValue({ label, set }: { label: string; set: TopSet }) {
  return (
    <div className="progress-compare__item">
      <dt>{label}</dt>
      <dd>
        <strong>{number(set.weight)} kg</strong>
        <span>{reps(set.reps)}</span>
        <small>
          <time dateTime={set.date}>{displayDate(set.date)}</time>
        </small>
      </dd>
    </div>
  );
}

function ComparisonView({ comparison }: { comparison: Comparison }) {
  if (comparison.status === 'empty')
    return (
      <p className="record-empty">
        Nenhum registro deste exercício no período escolhido.
      </p>
    );
  if (comparison.status === 'insufficient')
    return (
      <div className="progress-compare">
        <dl className="progress-compare__values">
          <SetValue label="Agora" set={comparison.now} />
        </dl>
        <p className="progress-delta" data-tone="neutral" role="status">
          Continue registrando seus treinos para acompanhar sua evolução.
        </p>
      </div>
    );
  const { before, now, delta, status } = comparison;
  const tone =
    status === 'improved'
      ? 'positive'
      : status === 'reduced'
        ? 'negative'
        : 'neutral';
  let main: string;
  let detail: string;
  if (status === 'same') {
    main = 'Mesma marca';
    detail = 'Mesma carga e mesmas repetições do início do período.';
  } else if (status === 'not-comparable' || !delta) {
    main = 'Sem comparação direta';
    detail =
      'As repetições são muito diferentes para comparar as cargas com segurança.';
  } else if (delta.kind === 'reps') {
    main = `${signed(delta.value)} ${Math.abs(delta.value) === 1 ? 'repetição' : 'repetições'}`;
    detail = 'Com a mesma carga.';
  } else {
    const dr = now.reps - before.reps;
    main = `${signed(delta.value)} kg`;
    detail =
      dr === 0
        ? 'Com as mesmas repetições.'
        : status === 'improved' && dr > 0
          ? `E ${plural(dr, 'repetição a mais', 'repetições a mais')}.`
          : 'Com repetições equivalentes.';
  }
  return (
    <div className="progress-compare">
      <dl className="progress-compare__values">
        <SetValue label="Antes" set={before} />
        <Icon name="arrow" size={18} className="progress-compare__arrow" />
        <SetValue label="Agora" set={now} />
      </dl>
      <p className="progress-delta" data-tone={tone}>
        <strong>{main}</strong>
        <span>{detail}</span>
      </p>
    </div>
  );
}

/** Indicadores avançados anteriores, preservados numa área recolhida. */
function OtherIndicators({
  state,
  today,
  period,
  exerciseId,
}: {
  state: AdvancedWorkoutState;
  today: string;
  period: TrainingPeriod;
  exerciseId: string;
}) {
  const [metric, setMetric] = useState<'reps' | 'volume' | 'rir'>('reps');
  const [load, setLoad] = useState('');
  const history = exerciseHistory(state.sessions, exerciseId, today, period);
  const loads = [
    ...new Set(history.flatMap((p) => p.sets.map((s) => s.weight))),
  ].sort((a, b) => b - a);
  const comparisonLoad = loads.some((n) => String(n) === load)
    ? Number(load)
    : loads[0];
  const points = history.flatMap((p) => {
    const repsAtLoad = p.sets
      .filter((s) => s.weight === comparisonLoad)
      .map((s) => s.reps);
    const value =
      metric === 'reps'
        ? repsAtLoad.length
          ? Math.max(...repsAtLoad)
          : null
        : p[metric];
    return value === null
      ? []
      : [{ id: p.id, date: p.date, name: p.name, value }];
  });
  const labels = {
    reps: `Mais repetições com ${number(comparisonLoad ?? 0)} kg`,
    volume: 'Volume válido',
    rir: 'RIR médio',
  };
  return (
    <Disclosure
      title="Outros indicadores"
      level={4}
      variant="text"
      className="progress-details"
    >
      <div className="progress-indicator-help">
        <span>Sobre estes indicadores</span>
        <ContextHelp title="Outros indicadores">
          <p>
            Repetições com a mesma carga: o máximo de repetições feitas com a
            carga escolhida em cada sessão.
          </p>
          <p>
            Volume válido: soma de carga × repetições das séries válidas do
            exercício na sessão (kg·rep).
          </p>
          <p>
            RIR médio: média das repetições em reserva preenchidas. Campo vazio
            não conta como zero; não há recomendação automática de carga.
          </p>
        </ContextHelp>
      </div>
      <div className="strength-fields">
        <CustomSelect
          label="Indicador"
          value={metric}
          options={[
            { value: 'reps', label: 'Repetições com a mesma carga' },
            { value: 'volume', label: 'Volume válido' },
            { value: 'rir', label: 'RIR médio' },
          ]}
          onChange={setMetric}
        />
        {metric === 'reps' && loads.length > 0 && (
          <CustomSelect
            label="Carga para comparar repetições"
            value={comparisonLoad === undefined ? '' : String(comparisonLoad)}
            options={loads.map((n) => ({
              value: String(n),
              label: `${number(n)} kg`,
            }))}
            onChange={setLoad}
          />
        )}
      </div>
      <ProgressChart
        points={points}
        label={labels[metric]}
        unit={metric === 'volume' ? 'kg·rep' : metric === 'rir' ? 'RIR' : 'rep'}
      />
    </Disclosure>
  );
}

function RecordsSection({
  state,
  today,
}: {
  state: AdvancedWorkoutState;
  today: string;
}) {
  const records = exerciseRecords(state.sessions, today);
  // Recolhível (componente oficial), fechado por padrão: com muitos
  // exercícios a lista ocuparia a tela inteira.
  return (
    <Disclosure
      title="Recordes"
      label="Recordes"
      level={3}
      count={records.length}
      hint={{ open: 'Ocultar', closed: 'Mostrar' }}
      className="progress-section progress-records-section"
      help={
        <ContextHelp title="Recordes">
          <p>
            Os recordes mostram suas melhores marcas registradas em cada
            exercício. A maior carga corresponde ao maior peso utilizado,
            enquanto outras métricas podem considerar também as repetições.
          </p>
          <p>
            São séries reais (nada é estimado), do histórico completo, apenas
            séries válidas de sessões concluídas. No empate, vale a data mais
            antiga. Correções e exclusões recalculam os recordes, que não dão
            XP.
          </p>
        </ContextHelp>
      }
    >
      <p className="record-hint">Todo o histórico · maior carga registrada.</p>
      {records.length ? (
        <ul className="progress-records">
          {records.map((r) => (
            <li className="progress-record" key={r.exercise.id}>
              <div className="progress-record__main">
                <h4>{r.exercise.name}</h4>
                <p>
                  <small>{r.unloaded ? 'Sem carga' : 'Maior carga'}</small>
                  <strong>
                    {r.unloaded
                      ? reps(r.load.reps)
                      : `${number(r.load.weight)} kg`}
                  </strong>
                </p>
              </div>
              <p className="progress-record__meta">
                {!r.unloaded && <span>{reps(r.load.reps)}</span>}
                <time dateTime={r.load.date}>{displayDate(r.load.date)}</time>
                {r.load.planName && <span>{r.load.planName}</span>}
              </p>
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
                <h5>Mais repetições por carga</h5>
                <ul>
                  {r.records.byLoad.map((b) => (
                    <li key={b.weight}>
                      <span>
                        {number(b.weight)} kg · <strong>{reps(b.reps)}</strong>
                      </span>
                      <time dateTime={b.date}>{displayDate(b.date)}</time>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      ) : (
        <p className="record-empty">
          Seus recordes aparecerão após a primeira série válida em uma sessão
          concluída.
        </p>
      )}
    </Disclosure>
  );
}

function VolumeSection({
  state,
  today,
  period,
}: {
  state: AdvancedWorkoutState;
  today: string;
  period: TrainingPeriod;
}) {
  const id = useId();
  const [includeWarmup, setIncludeWarmup] = useState(false);
  const summary = volumeSummary(state.sessions, today, period);
  const when = `Últimos ${periodDays[period]} dias`;
  return (
    <section className="progress-section" aria-labelledby={`${id}-title`}>
      <HelpHeading
        as="h3"
        id={`${id}-title`}
        title="Volume de treino"
        help={
          <ContextHelp title="Volume de treino">
            <p>
              O volume mostra a quantidade de trabalho registrada nos treinos.
              As séries válidas representam as séries efetivas de trabalho. A
              carga movimentada soma o peso utilizado multiplicado pelas
              repetições.
            </p>
            <p>
              Maior volume não significa necessariamente maior crescimento
              muscular.
            </p>
          </ContextHelp>
        }
      />
      {summary.sessions.length ? (
        <>
          <div className="progress-volume">
            <div className="progress-metric" data-primary="true">
              <div className="progress-metric__label">
                <span>Séries válidas</span>
                <ContextHelp title="Séries válidas">
                  <p>
                    Séries de trabalho concluídas, com carga e repetições, em
                    sessões concluídas. Aquecimento e séries não concluídas não
                    contam. É a mesma contagem do Mapa muscular.
                  </p>
                </ContextHelp>
              </div>
              <strong>{number(summary.validSets)}</strong>
              <small>
                {summary.validSets === 1 ? 'série válida' : 'séries válidas'} ·{' '}
                {when}
              </small>
            </div>
            <div className="progress-metric">
              <div className="progress-metric__label">
                <span>Carga movimentada</span>
                <ContextHelp title="Carga movimentada">
                  <p>
                    Soma de carga × repetições de cada série válida concluída (o
                    mesmo volume válido de antes). Séries sem carga adicional (0
                    kg) contam como séries, mas não somam carga.
                  </p>
                  <p>Um número maior não indica, sozinho, um treino melhor.</p>
                </ContextHelp>
              </div>
              <strong>{number(summary.load)} kg</strong>
              <small>{when}</small>
            </div>
          </div>
          <Disclosure
            title="Detalhes do volume"
            level={4}
            variant="text"
            className="progress-details"
          >
            <label className="strength-check">
              <input
                type="checkbox"
                checked={includeWarmup}
                onChange={(e) => setIncludeWarmup(e.target.checked)}
              />
              Incluir aquecimento no volume
            </label>
            <VolumeChart
              sessions={summary.sessions}
              includeWarmup={includeWarmup}
            />
            {summary.sessions.map((s) => (
              <details key={s.id} className="strength-exercise">
                <summary>
                  {displayDate(s.date)} · {s.planName} ·{' '}
                  {number(sessionVolume(s, includeWarmup))} kg·rep
                </summary>
                <ul>
                  {s.exercises.map((e) => (
                    <li className="strength-heading" key={e.id}>
                      <span>{e.exercise.name}</span>
                      <strong>
                        {number(exerciseVolume(e, includeWarmup))} kg·rep
                      </strong>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </Disclosure>
        </>
      ) : (
        <p className="record-empty">Nenhuma sessão concluída no período.</p>
      )}
    </section>
  );
}
