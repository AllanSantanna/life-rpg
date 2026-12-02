import { areas } from '../../modules/evolution/scoring';
import type { MissionCategory } from '../../modules/missions/types';
import {
  allPillarsEnabled,
  enabledPillars,
  isPillarEnabled,
  type PillarModules,
} from '../../modules/records/pillarModules';
import { useState } from 'react';
import { StatusDialog } from '../../shared/components/StatusDialog';
import { SettingSwitch } from './SettingSwitch';

const descriptions: Record<MissionCategory, string> = {
  Finanças: 'Receitas, despesas e investimentos. Classe: Estrategista.',
  Treinos: 'Dias treinados e fichas de musculação. Classe: Guerreiro.',
  Descanso: 'Horas de sono e meta diária. Classe: Guardião.',
  Conhecimento: 'Livros e páginas lidas. Classe: Sábio.',
};

/**
 * Modulação do app: o jogador escolhe os pilares que usa. A escolha fica no
 * estado do jogador (registros salvos e backup), porque altera XP e classe.
 * Desativar não apaga registros; reativar devolve o histórico às projeções.
 */
export function PillarModulesSettings({
  modules,
  onChange,
}: {
  modules: PillarModules;
  onChange: (pillar: MissionCategory, enabled: boolean) => void;
}) {
  const lastActive = enabledPillars(modules).length === 1;
  /** Pilar que o jogador tentou desativar sendo o último ativo. */
  const [refused, setRefused] = useState<MissionCategory | null>(null);
  return (
    <section
      className="panel record-section settings-section"
      aria-labelledby="settings-pillars-title"
    >
      <h2 id="settings-pillars-title">Pilares</h2>
      <p className="settings-section__hint">
        Use só os pilares que fazem sentido para você. Um pilar desativado fica
        apagado, não aceita registros e não conta para XP, Radar nem classe.
        Seus registros são mantidos e voltam a contar ao reativar.
      </p>
      <div className="settings-list">
        {areas.map((pillar) => {
          const checked = isPillarEnabled(modules, pillar);
          return (
            <SettingSwitch
              key={pillar}
              label={pillar}
              description={descriptions[pillar]}
              checked={checked}
              onChange={(enabled) => {
                // O interruptor é controlado: recusado, continua ligado.
                if (!enabled && checked && lastActive) setRefused(pillar);
                else onChange(pillar, enabled);
              }}
            />
          );
        })}
      </div>
      {!allPillarsEnabled(modules) && (
        <p className="settings-section__hint" role="note">
          A classe Mestre exige os quatro pilares ativos.
        </p>
      )}
      {refused && (
        <StatusDialog
          tone="warning"
          title="Mantenha ao menos um pilar ativo"
          message={`${refused} é o único pilar ativo. O Life RPG precisa de pelo menos um pilar ativado. Ative outro pilar antes de desativar ${refused}.`}
          primary={{ label: 'Entendi', onClick: () => setRefused(null) }}
          onClose={() => setRefused(null)}
        />
      )}
    </section>
  );
}
