import type { PlayerState } from '../../app/playerState';
import { ActionButton } from '../../shared/components/ActionButton';
import { PlayerHeader } from './PlayerHeader';
import type { CharacterProjection } from './character';
import { AchievementsSection } from '../gamification/achievements/AchievementsSection';

/**
 * Ficha do personagem. Nome e gênero são editados em Editar perfil
 * (`/perfil/editar`), aberto pelo botão da ficha.
 */
export function ProfilePage({
  state,
  facts,
  onOpenEvolution,
  onExploreClasses,
  onEditProfile,
  highlightAchievements = false,
}: {
  state: PlayerState;
  facts: CharacterProjection;
  onOpenEvolution: () => void;
  onExploreClasses: () => void;
  onEditProfile: () => void;
  /** Aberto pelo atalho "Ver conquistas" (`/perfil#conquistas`). */
  highlightAchievements?: boolean;
}) {
  return (
    <div className="character-sheet">
      <PlayerHeader
        player={state.profile}
        character={state.character}
        progress={facts.progress}
        dedication={facts.dedication}
        onOpenEvolution={onOpenEvolution}
        variant="profile"
        actions={
          <>
            <ActionButton icon="edit" onClick={onEditProfile}>
              Editar perfil
            </ActionButton>
            <ActionButton icon="grid" onClick={onExploreClasses}>
              Explorar classes
            </ActionButton>
          </>
        }
      />
      <AchievementsSection
        achievements={facts.achievements}
        highlighted={highlightAchievements}
      />
    </div>
  );
}
