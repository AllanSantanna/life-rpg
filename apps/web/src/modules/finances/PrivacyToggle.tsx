import type { ReactNode } from 'react';
import { Icon } from '../../shared/components/Icon';
import { FinancePrivacyContext } from './privacy';

/** Disponibiliza o modo privacidade para os componentes de Finanças. */
export function FinancePrivacyProvider({
  hidden,
  children,
}: {
  hidden: boolean;
  children: ReactNode;
}) {
  return (
    <FinancePrivacyContext.Provider value={hidden}>
      {children}
    </FinancePrivacyContext.Provider>
  );
}

/** Botão de olho que alterna a exibição dos valores. */
export function PrivacyToggle({
  hidden,
  onToggle,
}: {
  hidden: boolean;
  onToggle: () => void;
}) {
  // Nome fixo com `aria-pressed`; a dica visual descreve a próxima ação.
  return (
    <button
      type="button"
      className={`filter-button finance-privacy-toggle${hidden ? ' active' : ''}`}
      aria-pressed={hidden}
      aria-label="Ocultar valores"
      title={hidden ? 'Mostrar valores' : 'Ocultar valores'}
      onClick={onToggle}
    >
      <Icon name={hidden ? 'eyeOff' : 'eye'} size={18} />
    </button>
  );
}
