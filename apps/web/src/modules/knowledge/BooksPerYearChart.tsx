import { useId, useRef, useState } from 'react';
import { plural } from '../../shared/lib/plural';
import type { BooksYear } from './calculations';

/** Geometria do SVG (unidades do viewBox). */
const HEIGHT = 220;
const TOP = 24;
const BOTTOM = 190;
const LEFT = 36;
const RIGHT = 12;
const SLOT = 44;

/** Barra com topo arredondado (até 4 px) e base reta no eixo. */
function barPath(x: number, width: number, top: number) {
  const r = Math.min(4, BOTTOM - top, width / 2);
  return `M${x},${BOTTOM}V${top + r}Q${x},${top} ${x + r},${top}H${x + width - r}Q${x + width},${top} ${x + width},${top + r}V${BOTTOM}Z`;
}

function breakdown(row: BooksYear) {
  const parts = [
    row.imported && plural(row.imported, 'importado', 'importados'),
    row.library && plural(row.library, 'concluído no app', 'concluídos no app'),
  ].filter(Boolean);
  return parts.length ? ` (${parts.join(', ')})` : '';
}

/**
 * Livros lidos por ano: uma série (cor do pilar), barras finas com topo
 * arredondado, grade discreta e o total acima de cada barra. Passar o mouse,
 * tocar ou focar uma barra (Tab e setas) mostra a composição do ano; a tabela
 * em “Consultar valores” é a alternativa textual.
 */
export function BooksPerYearChart({ rows }: { rows: readonly BooksYear[] }) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const refs = useRef<(SVGRectElement | null)[]>([]);
  if (!rows.length) return null;
  const max = Math.max(...rows.map((row) => row.total), 1);
  // Grade em números inteiros: 0, metade e máximo (sem repetir valores).
  const ticks = [...new Set([0, Math.round(max / 2), max])];
  const width = LEFT + RIGHT + rows.length * SLOT;
  const y = (value: number) => BOTTOM - (value / max) * (BOTTOM - TOP);
  const bar = Math.min(24, SLOT - 16);
  const labelEvery = rows.length > 16 ? 2 : 1;
  const current = rows.find((row) => row.year === active);
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  return (
    <figure className="books-year-chart">
      <figcaption>{plural(total, 'livro', 'livros')} no total</figcaption>
      <div className="books-year-chart__scroll">
        <svg
          viewBox={`0 0 ${width} ${HEIGHT}`}
          width={width}
          height={HEIGHT}
          role="group"
          aria-label={`Livros lidos por ano, de ${rows[0]!.year} a ${rows.at(-1)!.year}`}
          onMouseLeave={() => setActive(null)}
        >
          {ticks.map((tick) => (
            <g key={tick} className="books-year-chart__grid">
              <line x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} />
              <text x={LEFT - 8} y={y(tick) + 4} textAnchor="end">
                {tick}
              </text>
            </g>
          ))}
          {rows.map((row, index) => {
            const center = LEFT + index * SLOT + SLOT / 2;
            const label = `${row.year}: ${plural(row.total, 'livro', 'livros')}${breakdown(row)}`;
            return (
              <g key={row.year}>
                {row.total > 0 && (
                  <path
                    className="books-year-chart__bar"
                    data-active={active === row.year || undefined}
                    d={barPath(center - bar / 2, bar, y(row.total))}
                  />
                )}
                {row.total > 0 && (
                  <text
                    className="books-year-chart__value"
                    x={center}
                    y={y(row.total) - 6}
                    textAnchor="middle"
                  >
                    {row.total}
                  </text>
                )}
                {index % labelEvery === 0 && (
                  <text
                    className="books-year-chart__year"
                    x={center}
                    y={BOTTOM + 18}
                    textAnchor="middle"
                  >
                    {row.year}
                  </text>
                )}
                {/* Área de toque maior que a barra, cobrindo o ano inteiro. */}
                <rect
                  ref={(element) => {
                    refs.current[index] = element;
                  }}
                  x={center - SLOT / 2}
                  y={TOP - 12}
                  width={SLOT}
                  height={BOTTOM - TOP + 12}
                  fill="transparent"
                  className="books-year-chart__hit"
                  role="img"
                  tabIndex={index === 0 ? 0 : -1}
                  aria-label={label}
                  aria-describedby={
                    active === row.year ? `${id}-tooltip` : undefined
                  }
                  onMouseEnter={() => setActive(row.year)}
                  onFocus={() => setActive(row.year)}
                  onClick={() => setActive(row.year)}
                  onKeyDown={(event) => {
                    const next =
                      event.key === 'ArrowRight'
                        ? Math.min(rows.length - 1, index + 1)
                        : event.key === 'ArrowLeft'
                          ? Math.max(0, index - 1)
                          : event.key === 'Home'
                            ? 0
                            : event.key === 'End'
                              ? rows.length - 1
                              : null;
                    if (next !== null) {
                      event.preventDefault();
                      refs.current[next]?.focus();
                    }
                    if (event.key === 'Escape') setActive(null);
                  }}
                />
              </g>
            );
          })}
          <line
            className="books-year-chart__axis"
            x1={LEFT}
            x2={width - RIGHT}
            y1={BOTTOM}
            y2={BOTTOM}
          />
        </svg>
      </div>
      <p
        id={`${id}-tooltip`}
        className="books-year-chart__tooltip"
        aria-live="polite"
      >
        {current
          ? `${current.year} · ${plural(current.total, 'livro', 'livros')}${breakdown(current)}`
          : 'Passe o mouse, toque ou use Tab e as setas para ver cada ano.'}
      </p>
      <details className="books-year-chart__table">
        <summary>Consultar valores</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Ano</th>
              <th scope="col">Total</th>
              <th scope="col">Importados</th>
              <th scope="col">Concluídos no app</th>
            </tr>
          </thead>
          <tbody>
            {[...rows].reverse().map((row) => (
              <tr key={row.year}>
                <th scope="row">{row.year}</th>
                <td>{row.total}</td>
                <td>{row.imported}</td>
                <td>{row.library}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
