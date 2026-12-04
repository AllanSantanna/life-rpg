import { useId, useRef, useState } from 'react';
import { displayDate } from '../../records/dates';
import { number } from './calculations';
export interface ProgressPoint {
  id: string;
  date: string;
  name: string;
  value: number;
}
export function ProgressChart({
  points,
  label,
  unit,
  format = number,
  fitToData = false,
  lowerIsBetter = false,
  emptyText = 'Nenhum registro para este exercício e período. O gráfico usa apenas séries válidas de sessões concluídas.',
  hint = 'Cada ponto representa uma sessão registrada, em ordem cronológica.',
}: {
  points: ProgressPoint[];
  label: string;
  unit: string;
  /** Texto de um valor (eixo, leitores de tela e dica). Padrão: número pt-BR. */
  format?: (value: number) => string;
  /**
   * Eixo ajustado aos valores (mínimo a máximo) em vez de começar em zero:
   * mostra variações pequenas, como o ritmo de corrida.
   */
  fitToData?: boolean;
  /** Valores menores ficam no alto (ritmo: menos segundos por km é melhor). */
  lowerIsBetter?: boolean;
  emptyText?: string;
  /** Primeira frase da explicação abaixo do gráfico. */
  hint?: string;
}) {
  const id = useId();
  const [activeId, setActiveId] = useState<string | null>(null);
  const refs = useRef<(SVGCircleElement | null)[]>([]);
  if (!points.length) return <p className="record-empty">{emptyText}</p>;
  const active = points.find((p) => p.id === activeId);
  const values = points.map((p) => p.value);
  const highest = Math.max(...values);
  const lowest = Math.min(...values);
  // Folga de 15% (ou 5% do valor, com um único valor) acima e abaixo.
  const pad = (highest - lowest) * 0.15 || highest * 0.05 || 1;
  const min = fitToData ? Math.max(0, lowest - pad) : 0;
  const max = fitToData ? highest + pad : Math.max(highest, 1);
  const x = (i: number) =>
    points.length === 1 ? 320 : 65 + (i / (points.length - 1)) * 540;
  const y = (v: number) => {
    const share = (v - min) / (max - min);
    return 200 - (lowerIsBetter ? 1 - share : share) * 170;
  };
  const path = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(p.value)}`)
    .join(' ');
  return (
    <figure className="strength-progress">
      <figcaption>
        {label} · {unit}
      </figcaption>
      <div className="strength-chart-scroll">
        <svg
          viewBox="0 0 640 250"
          role="group"
          aria-label={`${label}: ${points.length} ${points.length === 1 ? 'ponto registrado' : 'pontos registrados'}`}
        >
          {[0, 0.5, 1].map((t) => {
            const value = min + t * (max - min);
            return (
              <g key={t}>
                <line
                  x1={65}
                  x2={605}
                  y1={y(value)}
                  y2={y(value)}
                  className="strength-chart-grid"
                />
                <text x={55} y={y(value) + 4} textAnchor="end">
                  {format(value)}
                </text>
              </g>
            );
          })}
          {points.length > 1 && (
            <path d={path} className="strength-chart-line" fill="none" />
          )}
          {points.map((p, i) => (
            <g key={p.id}>
              <circle
                cx={x(i)}
                cy={y(p.value)}
                r={4}
                className="strength-chart-dot"
              />
              <circle
                ref={(el) => {
                  refs.current[i] = el;
                }}
                cx={x(i)}
                cy={y(p.value)}
                r={22}
                fill="transparent"
                role="button"
                tabIndex={0}
                aria-label={`${displayDate(p.date)} · ${p.name}: ${format(p.value)} ${unit}`}
                aria-describedby={
                  active?.id === p.id ? `${id}-tooltip` : undefined
                }
                onMouseEnter={() => setActiveId(p.id)}
                onFocus={() => setActiveId(p.id)}
                onClick={() => setActiveId(p.id)}
                onKeyDown={(event) => {
                  const next =
                    event.key === 'ArrowRight'
                      ? Math.min(points.length - 1, i + 1)
                      : event.key === 'ArrowLeft'
                        ? Math.max(0, i - 1)
                        : event.key === 'Home'
                          ? 0
                          : event.key === 'End'
                            ? points.length - 1
                            : null;
                  if (next !== null) {
                    event.preventDefault();
                    refs.current[next]?.focus();
                  }
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setActiveId(p.id);
                  }
                  if (event.key === 'Escape') setActiveId(null);
                }}
              />
              {(i === 0 || i === points.length - 1 || points.length <= 3) && (
                <text
                  x={x(i)}
                  y={232}
                  textAnchor={
                    points.length === 1 ? 'middle' : i === 0 ? 'start' : 'end'
                  }
                >
                  {displayDate(p.date)}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
      {active && (
        <p id={`${id}-tooltip`} role="tooltip" className="strength-tooltip">
          {displayDate(active.date)} · {active.name} ·{' '}
          <strong>
            {format(active.value)} {unit}
          </strong>
        </p>
      )}
      <p className="record-hint">
        {hint} Toque, passe o mouse ou use Tab e as setas para consultar
        valores. {points.length === 1 ? 'Seu primeiro ponto já está aqui.' : ''}
      </p>
    </figure>
  );
}
