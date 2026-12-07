import { useId, useState } from 'react';
import type { IconName } from '../../../shared/components/Icon';
import { ProgressBar } from '../../../shared/components/ProgressBar';
import { plural } from '../../../shared/lib/plural';
import { displayDate } from '../../records/dates';
import { Empty } from '../../records/RecordUI';
import { PeriodControl } from '../advanced/Controls';
import { periodDays, type TrainingPeriod } from '../advanced/calculations';
import { ProgressChart } from '../advanced/ProgressChart';
import { RecordCard } from '../RecordCard';
import { isRecentRecord, RECENT_RECORD_DAYS } from '../recentRecords';
import {
  distanceBars,
  formatClock,
  formatDistance,
  formatPace,
  paceSecondsPerKm,
  runRecords,
  runsInPeriod,
  summarizeRuns,
  type DistanceBar,
  type RunRecord,
} from './calculations';
import type { CardioSession } from './types';

/** Ritmo do eixo e das dicas, sem o sufixo "/km" (a unidade vem do gráfico). */
const paceText = (seconds: number) => formatPace(seconds).replace(' /km', '');

/** Barras de distância no mesmo visual do volume da musculação. */
function DistanceChart({
  bars,
  bucket,
}: {
  bars: DistanceBar[];
  bucket: 'day' | 'week';
}) {
  const id = useId();
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(...bars.map((bar) => bar.distanceMeters), 1);
  const describe = (bar: DistanceBar) =>
    `${bucket === 'day' ? displayDate(bar.start) : `Semana de ${displayDate(bar.start)}`}: ${formatDistance(bar.distanceMeters)}${bar.count ? `, ${plural(bar.count, 'corrida', 'corridas')}` : ''}`;
  const current = bars.find((bar) => bar.start === active);
  return (
    <figure className="volume-chart">
      <figcaption>
        Distância por {bucket === 'day' ? 'dia' : 'semana'} <small>km</small>
      </figcaption>
      <div
        className="volume-bars"
        role="list"
        aria-label={`Distância por ${bucket === 'day' ? 'dia' : 'semana'}`}
      >
        {bars.map((bar) => (
          <div
            role="listitem"
            className="volume-bar-column"
            key={bar.start}
            tabIndex={0}
            aria-label={describe(bar)}
            aria-describedby={active === bar.start ? `${id}-tip` : undefined}
            onMouseEnter={() => setActive(bar.start)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(bar.start)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(bar.start)}
          >
            <div className="volume-bar-space">
              {bar.distanceMeters > 0 && (
                <span
                  style={{ height: `${(bar.distanceMeters / max) * 100}%` }}
                />
              )}
            </div>
            <small>
              {bar.start.slice(8)}/{bar.start.slice(5, 7)}
            </small>
          </div>
        ))}
      </div>
      {current ? (
        <p id={`${id}-tip`} role="tooltip" className="strength-tooltip">
          {describe(current)}
        </p>
      ) : (
        <p className="record-hint">
          Toque, passe o mouse ou use Tab para ver a distância de cada barra.
        </p>
      )}
    </figure>
  );
}

/** Aba Evolução: período, totais do período, distância e ritmo. */
export function RunEvolution({
  sessions,
  today,
}: {
  sessions: readonly CardioSession[];
  today: string;
}) {
  const [period, setPeriod] = useState<TrainingPeriod>('month');
  const days = periodDays[period];
  const runs = runsInPeriod(sessions, today, days);
  const summary = summarizeRuns(runs, '0000-01-01', today);
  const bucket = period === 'week' ? 'day' : 'week';
  return (
    <div className="running-evolution">
      <div className="strength-period">
        <PeriodControl value={period} onChange={setPeriod} />
        <p className="record-hint">
          Últimos {days} dias, incluindo hoje
          {summary.count
            ? `: ${formatDistance(summary.distanceMeters)} em ${plural(summary.count, 'corrida', 'corridas')} · ritmo médio ${formatPace(summary.paceSecondsPerKm)}.`
            : '.'}
        </p>
      </div>
      {runs.length ? (
        <>
          <DistanceChart
            bars={distanceBars(runs, today, days, bucket)}
            bucket={bucket}
          />
          <ProgressChart
            label="Ritmo por corrida"
            unit="min/km"
            fitToData
            lowerIsBetter
            format={paceText}
            hint="Cada ponto é uma corrida, em ordem cronológica; mais alto é mais rápido."
            points={runs.map((item) => ({
              id: item.id,
              date: item.date,
              name: formatDistance(item.distanceMeters),
              value: paceSecondsPerKm(item) ?? 0,
            }))}
          />
        </>
      ) : (
        <Empty>Nenhuma corrida neste período. Escolha um período maior.</Empty>
      )}
    </div>
  );
}

const highlightIcons: Record<string, IconName> = {
  longest: 'mountain',
  fastest: 'bolt',
  total: 'layers',
  'longest-time': 'clock',
  'top-week': 'calendar',
};

const sessionMeta = (session: CardioSession) =>
  `${formatDistance(session.distanceMeters)} em ${formatClock(session.durationSeconds)} · ${displayDate(session.date)}`;

function HighlightCard({
  record,
  today,
  primary = false,
}: {
  record: RunRecord;
  today: string;
  primary?: boolean;
}) {
  const { session } = record;
  return (
    <RecordCard
      title={record.label}
      icon={highlightIcons[record.id] ?? 'trophy'}
      primary={primary}
      recent={isRecentRecord(session?.date, today)}
      value={record.value || undefined}
      meta={
        record.value
          ? session
            ? sessionMeta(session)
            : record.detail
          : record.missing || 'Sem registro.'
      }
    />
  );
}

/** Marca por distância: conquistada ou bloqueada com progresso até ela. */
function MarkCard({
  record,
  today,
  longestMeters,
}: {
  record: RunRecord;
  today: string;
  longestMeters: number;
}) {
  const { session } = record;
  const target = record.targetMeters ?? 0;
  return (
    <RecordCard
      chip
      title={record.short}
      icon={session ? 'target' : 'lock'}
      locked={!session}
      recent={isRecentRecord(session?.date, today)}
      value={
        <>
          <span className="sr-only">{record.label}: </span>
          {session ? record.value : 'A conquistar'}
        </>
      }
      progress={
        !session && (
          <ProgressBar
            label={`Progresso até ${record.short}: sua maior corrida tem ${formatDistance(longestMeters)} de ${formatDistance(target)}`}
            value={Math.min(longestMeters, target)}
            max={target}
          />
        )
      }
      meta={
        session
          ? sessionMeta(session)
          : `${record.missing} Sua maior: ${formatDistance(longestMeters)}.`
      }
    />
  );
}

/**
 * Aba Recordes: destaques (maior distância, melhor ritmo e total), marcas por
 * distância (conquistadas ou com progresso até elas) e outras marcas.
 */
export function RunRecords({
  sessions,
  today,
}: {
  sessions: readonly CardioSession[];
  today: string;
}) {
  const id = useId();
  if (!sessions.length)
    return <Empty>Seus recordes aparecem depois da primeira corrida.</Empty>;
  const records = runRecords(sessions);
  const find = (key: string) => records.find((item) => item.id === key)!;
  const longestMeters = find('longest').session?.distanceMeters ?? 0;
  return (
    <div className="record-cards">
      <ul className="record-cards__grid" aria-label="Destaques">
        {['longest', 'fastest', 'total'].map((key) => (
          <HighlightCard key={key} primary record={find(key)} today={today} />
        ))}
      </ul>
      <section
        className="record-cards__section"
        aria-labelledby={`${id}-marks`}
      >
        <div>
          <h4 id={`${id}-marks`}>Marcas por distância</h4>
          <p className="record-hint">
            Melhor ritmo entre as corridas desta distância ou mais.
          </p>
        </div>
        <ul className="record-cards__grid">
          {records
            .filter((record) => record.targetMeters)
            .map((record) => (
              <MarkCard
                key={record.id}
                record={record}
                today={today}
                longestMeters={longestMeters}
              />
            ))}
        </ul>
      </section>
      <ul className="record-cards__grid" aria-label="Outras marcas">
        {['longest-time', 'top-week'].map((key) => (
          <HighlightCard key={key} record={find(key)} today={today} />
        ))}
      </ul>
      <p className="record-hint">
        Os recordes de ritmo por distância usam o tempo total de cada corrida
        (por exemplo, uma corrida de 7 km conta para “5 km ou mais”), porque o
        registro não guarda parciais. Em empate, vale a corrida mais antiga.
        “Recente” marca recordes dos últimos {RECENT_RECORD_DAYS} dias.
      </p>
    </div>
  );
}
