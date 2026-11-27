import { Icon } from '../../shared/components/Icon';

/**
 * Acesso às Configurações dentro do Perfil, no celular e no tablet. No
 * computador o acesso fica no rodapé da navegação lateral.
 */
export function SettingsEntry({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      className="panel settings-entry"
      aria-describedby="settings-entry-hint"
      onClick={onOpen}
    >
      <span className="settings-entry__icon" aria-hidden="true">
        <Icon name="settings" size={20} />
      </span>
      <span className="settings-entry__text">
        <strong>Configurações</strong>
        <small id="settings-entry-hint">Interface e backup dos dados</small>
      </span>
      <Icon name="chevron" size={16} className="settings-entry__chevron" />
    </button>
  );
}
