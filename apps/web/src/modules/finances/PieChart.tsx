import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { HIDDEN_AMOUNT, useFinancePrivacy, useMoney } from './privacy';
import { formatTenths, percentTenths, pieSlices } from './pieChart';

/** Linha da pizza: valor em centavos e tom fixo (`data-tone` 0 a 6). */
export interface PieRow {
  /** Identificador estável (atributos `data-category`/`data-glow`). */
  key: string;
  /** Texto exibido no detalhe e na legenda (pode conter marcador “ *”). */
  label: string;
  /** Texto da descrição para leitores de tela; padrão: `label`. */
  summaryLabel?: string;
  value: number;
  /** Índice do token `--color-chart-(tone + 1)`. */
  tone: number;
  icon?: ReactNode;
  /** Substitui o valor da legenda quando a linha não tem valor positivo. */
  valueText?: string;
}

/** Toque seleciona sem passar por hover (não há ponteiro “sobre” no toque). */
const previewable = (event: PointerEvent) => event.pointerType !== 'touch';

/**
 * Pizza (setores até o centro) com legenda interativa, usada nas
 * distribuições de Finanças. O contêiner externo usa `.distribution-pie` e
 * fornece o título (`titleId`) e o estado vazio. Percentuais em décimos pelo
 * método dos maiores restos (somam 100,0%).
 *
 * Seleção (clique, toque ou teclado na legenda) e pré-visualização (hover do
 * mouse) são estados separados: ao tirar o mouse, volta a linha selecionada.
 * O destaque fica numa camada sobreposta com uma cópia de cada setor; só
 * opacidade, escala e brilho mudam (transições CSS), sem reconstruir o
 * gráfico. Nenhum texto é desenhado sobre os setores.
 */
export function PieChart({
  rows,
  titleId,
  legendLabel,
}: {
  rows: readonly PieRow[];
  titleId: string;
  legendLabel: string;
}) {
  const money = useMoney();
  const hidden = useFinancePrivacy();
  const share = (value: number) =>
    hidden ? `${HIDDEN_AMOUNT}%` : formatTenths(value);
  const values = rows.map((row) => Math.max(0, row.value));
  const tenths = percentTenths(values);
  const slices = pieSlices(values);
  const [selected, setSelected] = useState<string>();
  const [hovered, setHovered] = useState<string>();
  const indexOf = (key: string | undefined) =>
    key === undefined ? -1 : rows.findIndex((row) => row.key === key);
  // Seleção inicial: a maior fatia. Linhas que saem da lista voltam a ela.
  const chosen =
    indexOf(selected) >= 0 ? indexOf(selected) : (slices[0]?.index ?? 0);
  const shown = indexOf(hovered) >= 0 ? indexOf(hovered) : chosen;
  const current = rows[shown];
  const legend = useRef<HTMLUListElement>(null);
  const choose = (index: number) => setSelected(rows[index]?.key);
  function onLegendKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step =
      event.key === 'ArrowDown' || event.key === 'ArrowRight'
        ? 1
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
          ? -1
          : 0;
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? rows.length - 1
          : step
            ? (index + step + rows.length) % rows.length
            : -1;
    if (next < 0) return;
    event.preventDefault();
    choose(next);
    const buttons =
      legend.current?.querySelectorAll<HTMLButtonElement>('button');
    buttons?.[next]?.focus();
  }
  const shape = (slice: (typeof slices)[number], props: object) =>
    slice.path ? (
      <path d={slice.path} {...props} />
    ) : (
      <circle cx="100" cy="100" r="96" {...props} />
    );
  const summaryId = `${titleId}-summary`;
  return (
    <div className="distribution-pie__body">
      <div className="distribution-pie__figure">
        <svg
          viewBox="0 0 200 200"
          role="img"
          aria-labelledby={titleId}
          aria-describedby={summaryId}
          className="distribution-pie__svg"
          data-slices={slices.length}
          onPointerLeave={() => setHovered(undefined)}
        >
          <g className="distribution-pie__base">
            {slices.map((slice) => {
              const row = rows[slice.index]!;
              return (
                <g key={row.key}>
                  {shape(slice, {
                    className: `distribution-pie__slice${slice.index === shown ? ' is-active' : ''}`,
                    'data-tone': row.tone,
                    'data-category': row.key,
                    'data-selected': slice.index === chosen || undefined,
                    onPointerEnter: (event: PointerEvent) => {
                      if (previewable(event)) setHovered(row.key);
                    },
                    onClick: () => {
                      setHovered(undefined);
                      choose(slice.index);
                    },
                  })}
                </g>
              );
            })}
          </g>
          {/* Camada de destaque: cópias fixas dos setores, por cima. */}
          <g className="distribution-pie__highlights" aria-hidden="true">
            {slices.map((slice) => {
              const row = rows[slice.index]!;
              return (
                <g key={row.key}>
                  {shape(slice, {
                    className: 'distribution-pie__glow',
                    'data-tone': row.tone,
                    'data-glow': row.key,
                    'data-on': slice.index === shown || undefined,
                  })}
                </g>
              );
            })}
          </g>
        </svg>
        <p id={summaryId} className="sr-only">
          {rows
            .map(
              (row, index) =>
                `${row.summaryLabel ?? row.label}: ${money(values[index]!)}, ${share(tenths[index]!)}`,
            )
            .join('; ')}
          .
        </p>
      </div>
      <div className="distribution-pie__side">
        {current && (
          <p
            className="distribution-pie__detail"
            data-tone={current.tone}
            aria-live="polite"
          >
            {/* Nova montagem por linha: entrada curta, sem atraso. */}
            <span
              key={current.key}
              className="distribution-pie__detail-content"
            >
              <strong>{current.label}</strong>
              <span>
                {money(values[shown]!)} · {share(tenths[shown]!)}
              </span>
            </span>
          </p>
        )}
        <ul
          ref={legend}
          className="distribution-pie__legend"
          aria-label={legendLabel}
          onPointerLeave={() => setHovered(undefined)}
        >
          {rows.map((row, index) => (
            <li key={row.key}>
              <button
                type="button"
                data-tone={row.tone}
                data-shown={index === shown || undefined}
                aria-pressed={index === chosen}
                tabIndex={index === chosen ? 0 : -1}
                onPointerEnter={(event) => {
                  if (previewable(event.nativeEvent)) setHovered(row.key);
                }}
                onClick={() => {
                  setHovered(undefined);
                  choose(index);
                }}
                onFocus={() => choose(index)}
                onKeyDown={(event) => onLegendKey(event, index)}
              >
                <span
                  className="distribution-pie__swatch"
                  data-tone={row.tone}
                  aria-hidden="true"
                />
                <span className="distribution-pie__name">
                  {row.icon}
                  {row.label}
                </span>
                <span className="distribution-pie__value">
                  {values[index]! > 0
                    ? `${money(values[index]!)} · ${share(tenths[index]!)}`
                    : (row.valueText ?? `${money(0)} · 0%`)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
