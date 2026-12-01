import { useRef, useState } from 'react';
import { plural } from '../../shared/lib/plural';

/**
 * Botões de registro rápido de “Lendo agora”. Ao tocar, a quantidade (“+5”)
 * sobe a partir do próprio botão e some: a resposta aparece onde a ação
 * aconteceu. Toques seguidos empilham os indicadores. Com movimento reduzido,
 * o indicador só aparece e some, sem deslocamento.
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
  const [floats, setFloats] = useState<{ id: number; step: number }[]>([]);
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
            setFloats((items) => [...items, { id: sequence.current, step }]);
          }}
        >
          +{step} {step === 1 ? one : many}
          {floats
            .filter((item) => item.step === step)
            .map((item) => (
              <span
                key={item.id}
                className="book-row__float"
                aria-hidden="true"
                onAnimationEnd={() =>
                  setFloats((items) =>
                    items.filter((other) => other.id !== item.id),
                  )
                }
              >
                +{step}
              </span>
            ))}
        </button>
      ))}
    </div>
  );
}
