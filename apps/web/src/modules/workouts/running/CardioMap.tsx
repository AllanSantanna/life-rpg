import { useId, useState, type CSSProperties } from 'react';
import { Icon } from '../../../shared/components/Icon';
import { plural } from '../../../shared/lib/plural';
import { displayDate } from '../../records/dates';
import '../advanced/muscle-map/muscle-map.css';
import { toneLabels } from '../advanced/muscle-map/model';
import { useWorkoutClock } from '../advanced/useWorkoutClock';
import {
  AEROBIC_WINDOW_DAYS,
  aerobicRecovery,
  cardioTone,
  DEFAULT_RUN_EFFORT,
  FITNESS_WINDOW_DAYS,
  fitnessEstimate,
  formatVdot,
  type CardioTone,
} from './cardio';
import lungsImage from './art/lungs.webp';
import { formatDistance } from './calculations';
import type { CardioSession } from './types';

type CardioMode = 'fitness' | 'recovery';
const modes = [
  { id: 'fitness', label: 'Condicionamento', icon: 'bolt' },
  { id: 'recovery', label: 'Recuperação aeróbica', icon: 'shield' },
] as const;
const scale: [CardioTone, string][] = [
  ['ready', '≥ 90%'],
  ['recovering', '70–89%'],
  ['tired', '50–69%'],
  ['fatigued', '< 50%'],
];

/**
 * Ilustração anatômica (NIAID BioArt, domínio público; ver
 * art/PROVENANCE.md) colorida pela faixa do modo, como a base do mapa
 * muscular: cor com volume embaixo, detalhes da imagem em cinza por cima.
 */
function Figure({ tone, label }: { tone: CardioTone; label: string }) {
  return (
    <figure className={`cardio-map__figure muscle-tone-${tone}`}>
      <div
        className="cardio-map__art"
        role="img"
        aria-label={label}
        style={{ '--cardio-art': `url(${lungsImage})` } as CSSProperties}
      >
        <span className="cardio-map__tint" aria-hidden="true" />
        <img className="cardio-map__base" src={lungsImage} alt="" />
      </div>
      <figcaption>
        Ilustração: NIAID NIH BioArt Source (bioart.niaid.nih.gov/bioart/231)
      </figcaption>
    </figure>
  );
}

function Legend({ mode }: { mode: CardioMode }) {
  return (
    <div
      className="muscle-v2-legend"
      aria-label={`Legenda de ${mode === 'fitness' ? 'condicionamento' : 'recuperação aeróbica'}`}
    >
      <strong>
        {mode === 'fitness'
          ? 'Condicionamento em relação ao seu melhor'
          : 'Recuperação aeróbica estimada'}
      </strong>
      <ul>
        {[...scale, ['unknown', 'Sem dados suficientes'] as const].map(
          ([tone, range]) => (
            <li key={tone}>
              <span
                className={`muscle-v2-swatch muscle-tone-${tone}`}
                aria-hidden="true"
              />
              <span>
                {toneLabels[tone]}
                <small>{range}</small>
              </span>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

const runText = (session: CardioSession) =>
  `corrida de ${formatDistance(session.distanceMeters)} em ${displayDate(session.date)}`;

/**
 * Mapa cardiorrespiratório da Corrida: Condicionamento (VDOT atual em relação
 * ao seu melhor) e Recuperação aeróbica (carga residual das corridas), com as
 * faixas de cor da Recuperação do mapa muscular. Somente leitura.
 */
export function CardioMap({
  sessions,
  today,
}: {
  sessions: readonly CardioSession[];
  today: string;
}) {
  const uid = useId();
  const [mode, setMode] = useState<CardioMode>('fitness');
  const now = useWorkoutClock(mode === 'recovery');
  const fitness = fitnessEstimate(sessions, today);
  const recovery = aerobicRecovery(sessions, today, now);
  const percent = mode === 'fitness' ? fitness.percent : recovery.percent;
  const tone = cardioTone(percent);
  const title = mode === 'fitness' ? 'Condicionamento' : 'Recuperação aeróbica';
  let details: string[];
  if (mode === 'fitness') {
    const { best, current } = fitness;
    details = !best
      ? [
          'Registre uma corrida a partir de 1,5 km para estimar o condicionamento.',
        ]
      : !current
        ? [
            `Sem corrida nos últimos ${FITNESS_WINDOW_DAYS} dias.`,
            `Seu melhor: VDOT ${formatVdot(best.value)} (${runText(best.session)}).`,
          ]
        : [
            `VDOT atual ${formatVdot(current.value)} (${runText(current.session)}).`,
            `Seu melhor: VDOT ${formatVdot(best.value)} (${runText(best.session)}).`,
          ];
  } else
    details =
      recovery.percent === null
        ? [`Sem corridas nos últimos ${AEROBIC_WINDOW_DAYS} dias.`]
        : [
            `${plural(recovery.runs, 'corrida', 'corridas')} nos últimos ${AEROBIC_WINDOW_DAYS} dias · carga residual ${Math.round(recovery.residual)}.`,
            ...(recovery.assumedEffort
              ? [
                  `${plural(recovery.assumedEffort, 'corrida', 'corridas')} sem esforço informado: considerado esforço ${DEFAULT_RUN_EFFORT}.`,
                ]
              : []),
          ];
  const reading = percent === null ? 'Sem dados suficientes' : `${percent}%`;
  return (
    <section
      className="muscle-v2 cardio-map"
      aria-label="Mapa cardiorrespiratório"
    >
      <header className="muscle-v2-heading">
        <div className="muscle-v2-title">
          <span className="muscle-v2-emblem">
            <Icon name="heart" size={30} />
          </span>
          <div>
            <h3>Mapa cardiorrespiratório</h3>
            <p>
              Estime o condicionamento pelo desempenho nas corridas e a
              recuperação aeróbica pela carga das corridas recentes.
            </p>
          </div>
        </div>
        <Method />
      </header>
      <div className="muscle-v2-toolbar">
        <div
          className="muscle-v2-modes"
          role="tablist"
          aria-label="Modo do mapa cardiorrespiratório"
        >
          {modes.map((item, index) => (
            <button
              type="button"
              key={item.id}
              id={`${uid}-${item.id}`}
              role="tab"
              aria-selected={mode === item.id}
              aria-controls={`${uid}-panel`}
              tabIndex={mode === item.id ? 0 : -1}
              onClick={() => setMode(item.id)}
              onKeyDown={(e) => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key))
                  return;
                e.preventDefault();
                const next =
                  e.key === 'Home'
                    ? modes[0]
                    : e.key === 'End'
                      ? modes[modes.length - 1]!
                      : modes[(index + 1) % modes.length]!;
                setMode(next.id);
                document.getElementById(`${uid}-${next.id}`)?.focus();
              }}
            >
              <Icon name={item.icon} size={22} />
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div
        id={`${uid}-panel`}
        role="tabpanel"
        aria-labelledby={`${uid}-${mode}`}
        className="cardio-map__panel"
      >
        <div className="cardio-map__body">
          <Figure
            tone={tone}
            label={`Pulmões e vias aéreas · ${title}: ${reading}`}
          />
          <div className="cardio-map__reading" aria-live="polite">
            <p className="cardio-map__value">{reading}</p>
            <strong>
              {title} · {toneLabels[tone]}
            </strong>
            {details.map((line) => (
              <p key={line} className="record-hint">
                {line}
              </p>
            ))}
          </div>
        </div>
        <Legend mode={mode} />
        <p className="record-hint">
          Estimativa orientativa a partir dos seus registros, não exame nem
          diagnóstico. Não mede capacidade pulmonar, que só a espirometria
          avalia.
        </p>
      </div>
    </section>
  );
}

/** Método, no mesmo lugar do "Como funciona" do mapa muscular. */
function Method() {
  return (
    <details className="muscle-v2-help">
      <summary>Como é calculado</summary>
      <div>
        <h4>Condicionamento</h4>
        <p>
          O VDOT (VO2máx estimado pelo desempenho, em ml/kg/min) usa as equações
          de Daniels e Gilbert (1979): custo de oxigênio pela velocidade e
          fração do VO2máx sustentável pela duração. Entram todas as corridas de
          1,5 km a 5 horas. Uma corrida leve dá um VDOT menor que uma prova, por
          isso vale o melhor de cada período. O percentual compara o melhor VDOT
          dos últimos {FITNESS_WINDOW_DAYS} dias com o seu melhor de todo o
          histórico (100%).
        </p>
        <h4>Recuperação aeróbica</h4>
        <p>
          Cada corrida dos últimos {AEROBIC_WINDOW_DAYS} dias soma uma carga de
          esforço percebido × minutos (método session-RPE, de Foster), que cai
          pela metade a cada 48 horas, a mesma meia-vida do mapa muscular. Sem
          esforço informado, vale {DEFAULT_RUN_EFFORT}. Sem horário gravado,
          conta a partir do fim do dia da corrida. Os parâmetros são escolhas do
          aplicativo, não uma medida fisiológica validada.
        </p>
        <p>
          As cores seguem as faixas da Recuperação do mapa muscular. Nada aqui
          altera XP, Radar ou classes.
        </p>
      </div>
    </details>
  );
}
