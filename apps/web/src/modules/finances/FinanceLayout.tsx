import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import { Tabs } from '../../shared/components/Tabs';

const FOCUSABLE =
  'input:not([type="hidden"]):not([disabled]), [role="combobox"]:not([disabled]), textarea, button:not([disabled])';

/**
 * Formulário aberto sob demanda: recebe o foco ao abrir e devolve o foco ao
 * controle que o abriu quando é fechado, como `FinancialConfirmation`.
 */
export function InlineForm({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    ref.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    return () => {
      if (
        previous instanceof HTMLElement &&
        previous.isConnected &&
        // Não retira o foco de outro controle escolhido pelo usuário.
        (document.activeElement === document.body ||
          document.activeElement === null)
      )
        previous.focus();
    };
  }, []);
  return (
    <div ref={ref} className="finance-inline-form">
      {children}
    </div>
  );
}

export type { Tab as FinanceTab } from '../../shared/components/Tabs';
/** Abas de Finanças: `Tabs` oficial com o bloco de estilos `finance-tabs`. */
export function FinanceTabs<Id extends string>(
  props: Omit<ComponentProps<typeof Tabs<Id>>, 'className'>,
) {
  return <Tabs {...props} className="finance-tabs" />;
}

/**
 * Interruptor liga/desliga de formulários financeiros. Reutiliza o padrão
 * oficial `.strength-switch` (checkbox com `role="switch"`); desligado, o campo
 * não participa do `FormData`.
 */
export function SwitchField({
  label,
  description,
  name,
  checked,
  onChange,
  help,
}: {
  label: string;
  description?: string;
  name?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Ajuda contextual ao lado, fora do rótulo (não aninha botões no label). */
  help?: ReactNode;
}) {
  const field = (
    <label className="strength-switch finance-switch">
      <span>
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        name={name}
        aria-label={label}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span aria-hidden="true" className="strength-switch-track" />
    </label>
  );
  return help ? (
    <div className="finance-switch-row">
      {field}
      {help}
    </div>
  ) : (
    field
  );
}
