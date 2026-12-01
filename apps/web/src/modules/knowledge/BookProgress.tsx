import { useState, type ReactNode } from 'react';
import { ProgressBar } from '../../shared/components/ProgressBar';

/**
 * Barra de progresso do livro com resposta visual ao avançar: a barra cresce
 * suavemente, um brilho percorre a parte preenchida e o texto do progresso
 * pulsa uma vez. Só reage a aumentos (correções para menos não brilham).
 * Com movimento reduzido, só a largura muda, sem animação.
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
  // Valor anterior guardado no estado: detecta o avanço durante a renderização.
  const [previous, setPrevious] = useState(value);
  const [boost, setBoost] = useState(0);
  if (value !== previous) {
    setPrevious(value);
    if (value > previous) setBoost((count) => count + 1);
  }
  const percentage = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="book-progress" data-boost={boost || undefined}>
      <p key={`text-${boost}`} className="book-progress__text">
        {children}
      </p>
      <div className="book-progress__bar">
        <ProgressBar label={label} value={value} max={max} />
        {boost > 0 && (
          <span
            key={`shine-${boost}`}
            className="book-progress__shine"
            style={{ width: `${percentage}%` }}
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );
}
