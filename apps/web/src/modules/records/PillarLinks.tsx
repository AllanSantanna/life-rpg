import type { View } from '../../app/Navigation';
import type { MissionCategory } from '../missions/types';
const pillarLinks = [
  {
    view: 'finances',
    title: 'Finanças',
  },
  {
    view: 'workouts',
    title: 'Treinos',
  },
  {
    view: 'rest',
    title: 'Descanso',
  },
  {
    view: 'knowledge',
    title: 'Conhecimento',
  },
] as const satisfies readonly { view: View; title: MissionCategory }[];
export function PillarLinks({
  current,
  navigate,
  disabled = [],
}: {
  current: View;
  navigate: (view: View) => void;
  /** Pilares desativados na modulação: apagados, abrem o aviso do pilar. */
  disabled?: readonly MissionCategory[];
}) {
  return (
    <nav
      aria-label="Quatro pilares"
      className={`pillar-links ${current === 'pillars' ? 'pillar-hub' : ''}`}
    >
      {pillarLinks.map((pillar) => {
        const off = disabled.includes(pillar.title);
        return (
          <button
            type="button"
            key={pillar.view}
            data-area={pillar.title}
            data-pillar-disabled={off || undefined}
            className={current === pillar.view ? 'selected' : ''}
            aria-current={current === pillar.view ? 'page' : undefined}
            onClick={() => navigate(pillar.view)}
          >
            <strong>{pillar.title}</strong>
            {off && <small>Desativado</small>}
          </button>
        );
      })}
    </nav>
  );
}
