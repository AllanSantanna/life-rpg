import { useEffect, useRef, useState } from 'react';
import { plural } from '../../shared/lib/plural';

/** Duração do brilho; igual à animação `quick-glow` do CSS. */
export const GLOW_MS = 450;

/**
 * Botões de registro rápido de “Lendo agora”. Ao tocar, o próprio botão
 * acende um brilho verde sutil e rápido (confirmação no lugar da ação).
 * Toques seguidos reiniciam o brilho. A remoção usa um temporizador, e não
 * o fim da animação: com movimento reduzido o app desliga as animações e o
 * evento nunca dispararia (o brilho ficaria aceso). Nesse modo aparece só um
 * contorno verde estático pelo mesmo tempo.
 */
export function QuickAddButtons({
  title,
  steps,
  unit,
  onAdd,
}: {
  title: string;
  steps: readonly number[];
  unit: [string, string];
  /** Retorna `true` quando o registro foi aceito. */
  onAdd: (step: number) => boolean;
}) {
  const [one, many] = unit;
  const sequence = useRef(0);
  const [glows, setGlows] = useState<{ id: number; step: number }[]>([]);
  const timers = useRef(new Set<number>());
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);
  return (
    <div
      className="book-row__quick"
      role="group"
      aria-label={`Registrar hoje em ${title}`}
    >
      {steps.map((step) => (
        <button
          key={step}
          type="button"
          className="filter-button book-row__quick-button"
          aria-label={`Registrar ${plural(step, one, many)} hoje em ${title}`}
          onClick={() => {
            if (!onAdd(step)) return;
            sequence.current += 1;
            const id = sequence.current;
            // Um brilho por botão: um novo toque reinicia a animação.
            setGlows((items) => [
              ...items.filter((item) => item.step !== step),
              { id, step },
            ]);
            const timer = window.setTimeout(() => {
              timers.current.delete(timer);
              setGlows((items) => items.filter((item) => item.id !== id));
            }, GLOW_MS);
            timers.current.add(timer);
          }}
        >
          +{step} {step === 1 ? one : many}
          {glows
            .filter((item) => item.step === step)
            .map((item) => (
              <span
                key={item.id}
                className="book-row__glow"
                aria-hidden="true"
              />
            ))}
        </button>
      ))}
    </div>
  );
}
