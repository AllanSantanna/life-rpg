import { useId, type KeyboardEvent, type ReactNode } from 'react';

export interface Tab<Id extends string> {
  id: Id;
  label: string;
}

/**
 * Abas oficiais (`tablist`/`tab`/`tabpanel`): roving tabIndex, setas, Home e
 * End, botões `.filter-button` com `.active`. Um único painel mostra o
 * conteúdo da aba ativa. `className` define o bloco de estilos
 * (`{className}`, `__list`, `__actions` e `__panel`), como `finance-tabs`.
 * `actions` opcional fica ao lado da lista, fora do `tablist`.
 */
export function Tabs<Id extends string>({
  label,
  tabs,
  active,
  onChange,
  className = 'tabs',
  actions,
  children,
}: {
  label: string;
  tabs: readonly Tab<Id>[];
  active: Id;
  onChange: (id: Id) => void;
  className?: string;
  /** Controles ao lado das abas (não são abas), como o botão de privacidade. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next =
      event.key === 'ArrowRight'
        ? (index + 1) % tabs.length
        : event.key === 'ArrowLeft'
          ? (index + tabs.length - 1) % tabs.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? tabs.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    onChange(tabs[next]!.id);
    document.getElementById(`${id}-tab-${tabs[next]!.id}`)?.focus();
  }
  return (
    <div className={className}>
      <div role="tablist" aria-label={label} className={`${className}__list`}>
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`${id}-tab-${tab.id}`}
            aria-controls={`${id}-panel`}
            aria-selected={tab.id === active}
            tabIndex={tab.id === active ? 0 : -1}
            className={`filter-button${tab.id === active ? ' active' : ''}`}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => move(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {actions && <div className={`${className}__actions`}>{actions}</div>}
      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${active}`}
        className={`${className}__panel`}
      >
        {children}
      </div>
    </div>
  );
}
