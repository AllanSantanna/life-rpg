import { useId, useState } from 'react';
import { plural } from '../../../shared/lib/plural';
import { displayDate } from '../../records/dates';
import { Empty } from '../../records/RecordUI';
import { PeriodControl } from '../advanced/Controls';
import { periodDays, type TrainingPeriod } from '../advanced/calculations';
import { ProgressChart } from '../advanced/ProgressChart';
import {
  distanceBars,
  formatDistance,
  formatPace,
  paceSecondsPerKm,
  runRecords,
  runsInPeriod,
  summarizeRuns,
  type DistanceBar,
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

/** Aba Recordes: marcas pessoais de todo o histórico. */
export function RunRecords({
  sessions,
}: {
  sessions: readonly CardioSession[];
}) {
  if (!sessions.length)
    return <Empty>Seus recordes aparecem depois da primeira corrida.</Empty>;
  return (
    <>
      <ul className="record-list run-records">
        {runRecords(sessions).map((record) => (
          <li key={record.id}>
            <div>
              <strong>{record.label}</strong>
              <p>
                {record.value ? (
                  <>
                    <span className="run-records__value">{record.value}</span>
                    {record.session &&
                      ` · ${formatDistance(record.session.distanceMeters)} em ${displayDate(record.session.date)}`}
                  </>
                ) : (
                  record.missing
                )}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="record-hint">
        Os recordes de ritmo por distância usam o tempo total de cada corrida
        (por exemplo, uma corrida de 7 km conta para “5 km ou mais”), porque o
        registro não guarda parciais. Em empate, vale a corrida mais antiga.
      </p>
    </>
  );
}
