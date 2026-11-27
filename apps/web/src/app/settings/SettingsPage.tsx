import type { ReactNode } from 'react';
import { Icon } from '../../shared/components/Icon';

/**
 * Tela única de Configurações, usada no celular e no computador; só o ponto
 * de acesso muda (aba Perfil no celular, rodapé da navegação lateral no
 * computador). A rota própria (`/configuracoes`) usa o histórico do
 * navegador, então o Voltar do sistema retorna à tela anterior.
 */
export function SettingsPage({
  onBack,
  children,
}: {
  /** Retorno explícito ao Perfil, exibido no celular. */
  onBack: () => void;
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
      {children}
    </div>
  );
}
