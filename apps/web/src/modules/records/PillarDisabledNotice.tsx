import { ActionButton } from '../../shared/components/ActionButton';
import type { MissionCategory } from '../missions/types';

/**
 * Exibido no lugar da página de um pilar desativado na modulação. Os registros
 * continuam guardados; só a ativação nas Configurações libera o uso.
 */
export function PillarDisabledNotice({
  pillar,
  onOpenSettings,
}: {
  pillar: MissionCategory;
  onOpenSettings: () => void;
}) {
  return (
    <section
      className="panel record-section"
      aria-labelledby="pillar-disabled-title"
      data-area={pillar}
    >
      <h2 id="pillar-disabled-title">{pillar} está desativado</h2>
      <p className="record-hint">
        Você escolheu não usar este pilar. Enquanto estiver desativado, ele não
        aceita registros e não conta para XP, Radar nem classe. Os registros já
        feitos continuam guardados e voltam a contar quando você reativar.
      </p>
      <ActionButton icon="settings" onClick={onOpenSettings}>
        Ativar em Configurações
      </ActionButton>
    </section>
  );
}
