import {
  useId,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Icon, type IconName } from '../../shared/components/Icon';

export interface WorkoutTab<T extends string> {
  id: T;
  /** Nome acessível da aba. */
  label: string;
  /** Texto visível sob o ícone. */
  short: string;
  icon: IconName;
}

/**
 * Abas com ícone dos espaços de treino (Musculação avançada e Corrida):
 * tablist/tab/tabpanel, foco itinerante e setas, Home e End.
 */
export function WorkoutTabs<T extends string>({
  label,
  tabs,
  active,
  onChange,
  children,
}: {
  label: string;
  tabs: readonly WorkoutTab<T>[];
  active: T;
  onChange: (tab: T) => void;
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
    if (next !== null) {
      event.preventDefault();
      onChange(tabs[next]!.id);
      document.getElementById(`${id}-tab-${tabs[next]!.id}`)?.focus();
    }
  }
  return (
    <>
      <div
        role="tablist"
        aria-label={label}
        className="strength-tabs"
        style={
          {
            '--strength-tab-count': tabs.length,
            // Até 600 px, seis abas ou mais ficam em duas linhas iguais.
            '--strength-tab-narrow-columns':
              tabs.length >= 6 ? Math.ceil(tabs.length / 2) : tabs.length,
          } as CSSProperties
        }
      >
        {tabs.map((t, index) => (
          <button
            type="button"
            role="tab"
            key={t.id}
            id={`${id}-tab-${t.id}`}
            aria-label={t.label}
            aria-controls={`${id}-panel`}
            aria-selected={active === t.id}
            tabIndex={active === t.id ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => move(e, index)}
          >
            <Icon name={t.icon} />
            <span>{t.short}</span>
          </button>
        ))}
      </div>
      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${active}`}
        tabIndex={0}
        className="strength-tabpanel"
      >
        {children}
      </div>
    </>
  );
}
