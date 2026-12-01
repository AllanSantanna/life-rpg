import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from './Icon';
import './NumberStepper.css';

type Props = {
  /** Nome do dado, usado nos botões (“Diminuir {label}”) e na validação. */
  label: string;
  name?: string;
  min?: number;
  max?: number;
  step?: number;
  required?: boolean;
  placeholder?: string;
  /** Controlado: texto com dígitos (vazio quando não informado). */
  value?: string;
  /** Não controlado: valor inicial. */
  defaultValue?: number | string | undefined;
  onChange?: (value: string) => void;
};

const digits = (text: string) => text.replace(/\D/g, '').slice(0, 9);

/**
 * Quantidade inteira (páginas, capítulos, dias…): campo digitável com
 * teclado numérico entre os botões “−” e “+”, no visual dos controles do app
 * e sem as setas nativas do navegador. Setas ↑/↓ e PageUp/PageDown ajustam
 * pelo teclado; os botões ficam fora da ordem de Tab (o campo já ajusta).
 * Use dentro de `Field`: o rótulo nomeia o campo, que vem primeiro no DOM.
 * Valores fora de `min`/`max` são recusados pela validação do formulário.
 */
export function NumberStepper({
  label,
  name,
  min = 1,
  max = 1_000_000,
  step = 1,
  required,
  placeholder,
  value,
  defaultValue,
  onChange,
}: Props) {
  const [own, setOwn] = useState(
    defaultValue === undefined ? '' : digits(String(defaultValue)),
  );
  const text = value ?? own;
  const input = useRef<HTMLInputElement>(null);
  const number = text === '' ? null : Number(text);

  useLayoutEffect(() => {
    input.current?.setCustomValidity(
      number !== null && (number < min || number > max)
        ? `Informe um número de ${min.toLocaleString('pt-BR')} a ${max.toLocaleString('pt-BR')}.`
        : '',
    );
  }, [number, min, max]);

  function set(next: string) {
    if (value === undefined) setOwn(next);
    onChange?.(next);
  }
  function shift(amount: number) {
    const base = number ?? (amount > 0 ? min - amount : min);
    set(String(Math.min(max, Math.max(min, base + amount))));
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const amounts: Record<string, number> = {
      ArrowUp: step,
      ArrowDown: -step,
      PageUp: step * 10,
      PageDown: -step * 10,
    };
    const amount = amounts[event.key];
    if (amount === undefined) return;
    event.preventDefault();
    shift(amount);
  }
  return (
    <span className="number-stepper">
      <input
        ref={input}
        name={name}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        required={required}
        placeholder={placeholder}
        value={text}
        onChange={(event) => set(digits(event.target.value))}
        onKeyDown={onKeyDown}
      />
      <button
        type="button"
        className="number-stepper__button number-stepper__button--down"
        tabIndex={-1}
        aria-label={`Diminuir ${label}`}
        disabled={number === null || number <= min}
        onClick={() => shift(-step)}
      >
        <Icon name="minus" size={16} />
      </button>
      <button
        type="button"
        className="number-stepper__button number-stepper__button--up"
        tabIndex={-1}
        aria-label={`Aumentar ${label}`}
        disabled={number !== null && number >= max}
        onClick={() => shift(step)}
      >
        <Icon name="plus" size={16} />
      </button>
    </span>
  );
}
