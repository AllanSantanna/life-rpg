import type { ReactNode } from 'react';
import { Icon } from '../../shared/components/Icon';
import type { InterfaceSettings } from './interfaceSettings';
import { SettingSwitch } from './SettingSwitch';

/**
 * Tela única de Configurações, usada no celular e no computador; só o ponto
 * de acesso muda (aba Perfil no celular, rodapé da navegação lateral no
 * computador). A rota própria (`/configuracoes`) usa o histórico do
 * navegador, então o Voltar do sistema retorna à tela anterior.
 */
export function SettingsPage({
  settings,
  persisted = true,
  onChange,
  onBack,
  children,
}: {
  settings: InterfaceSettings;
  /** `false` quando a última escolha não pôde ser gravada neste navegador. */
  persisted?: boolean;
  onChange: (patch: Partial<InterfaceSettings>) => void;
  /** Retorno explícito ao Perfil, exibido no celular. */
  onBack: () => void;
  /** Seção de gerenciamento de dados. */
  children?: ReactNode;
}) {
  return (
    <div className="settings-page">
      <button
        type="button"
        className="text-action settings-back"
        onClick={onBack}
      >
        <Icon name="back" size={18} />
        Voltar ao Perfil
      </button>
      <section
        className="panel record-section settings-section"
        aria-labelledby="settings-interface-title"
      >
        <h2 id="settings-interface-title">Interface</h2>
        <div className="settings-list">
          <SettingSwitch
            label="Mostrar Ações Rápidas"
            description="Exibir o botão de acesso rápido às atividades."
            checked={settings.showQuickActions}
            onChange={(showQuickActions) => onChange({ showQuickActions })}
          />
          <SettingSwitch
            label="Mostrar Comando por Voz"
            description="Exibir o botão de registro de atividades por voz."
            checked={settings.showVoiceCommands}
            onChange={(showVoiceCommands) => onChange({ showVoiceCommands })}
          />
        </div>
        {!persisted && (
          <p className="record-error" role="alert">
            Não foi possível salvar a preferência neste navegador. A escolha
            vale apenas até fechar o aplicativo.
          </p>
        )}
      </section>
      {children}
    </div>
  );
}
