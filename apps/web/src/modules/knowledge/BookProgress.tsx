import type { ReactNode } from 'react';
import { ProgressBar } from '../../shared/components/ProgressBar';

/**
 * Texto e barra de progresso do livro. A barra usa a cor do pilar e cresce
 * suavemente quando a leitura avança (sem transição com movimento reduzido).
 */
export function BookProgress({
  label,
  value,
  max,
  children,
}: {
  label: string;
  value: number;
  max: number;
  /** Texto do progresso (“10 / 300 páginas · 3%”). */
  children: ReactNode;
}) {
  return (
    <div className="book-progress">
      <p>{children}</p>
      <ProgressBar label={label} value={value} max={max} />
    </div>
  );
}
