import { BrandLogo } from '../shared/components/BrandLogo';
import { Icon, type IconName } from '../shared/components/Icon';
import type { ReactNode } from 'react';
import { pillarViews, type View } from './views';
import './settings/settings.css';
export type { View } from './views';
const links: { id: View; label: string; icon: IconName; number: string }[] = [
  { id: 'home', label: 'Início', icon: 'home', number: '01' },
  { id: 'goals', label: 'Quests', icon: 'clipboard', number: '02' },
  { id: 'stats', label: 'Estatísticas', icon: 'chart', number: '03' },
  { id: 'pillars', label: 'Pilares', icon: 'grid', number: '04' },
  { id: 'profile', label: 'Perfil', icon: 'user', number: '05' },
];
/**
 * Pilares agrupa as páginas dos pilares; Perfil agrupa a galeria de classes
 * e Editar perfil.
 * Configurações pertence ao Perfil no celular (acesso pela aba Perfil); no
 * computador tem item próprio no rodapé da navegação lateral.
 */
function isActive(link: View, current: View) {
  return (
    current === link ||
    (link === 'pillars' &&
      (pillarViews.includes(current) || current === 'bookEdit')) ||
    (link === 'profile' && (current === 'classes' || current === 'profileEdit'))
  );
}
export function Navigation({
  current,
  onNavigate,
  children,
}: {
  current: View;
  onNavigate: (view: View) => void;
  /** Ações rápidas: flutuam acima da barra no celular; abaixo da lista no computador. */
  children?: ReactNode;
}) {
  return (
    <aside className="sidebar">
      <div className="hidden lg:block">
        <a
          href="#main"
          className="mb-12 flex items-center gap-3 px-3"
          aria-label="Life RPG — ir ao conteúdo"
        >
          <BrandLogo />
        </a>
        <p className="eyebrow mb-4 px-3 text-muted">Área do jogador</p>
      </div>
      <nav
        aria-label="Navegação principal"
        className="flex w-full justify-around gap-1 lg:flex-col lg:gap-2"
      >
        {links.map((link) => {
          const active = isActive(link.id, current);
          // Em Configurações, a aba Perfil fica destacada na barra inferior;
          // no computador o destaque é do item próprio (ver settings.css).
          const settingsParent =
            link.id === 'profile' && current === 'settings';
          return (
            <button
              type="button"
              key={link.id}
              className={`nav-item ${active || settingsParent ? 'active' : ''}`}
              data-settings-parent={settingsParent || undefined}
              onClick={() => onNavigate(link.id)}
              aria-current={active ? 'page' : undefined}
            >
              <Icon name={link.icon} size={20} />
              <span>{link.label}</span>
              <span
                aria-hidden="true"
                className="ml-auto hidden font-mono text-[10px] opacity-40 lg:block"
              >
                {link.number}
              </span>
            </button>
          );
        })}
      </nav>
      {children}
      {/* Rodapé fixo pela coluna flexível da navegação lateral (margem
          automática), independente das Ações rápidas e do Comando por voz. */}
      <div className="sidebar-footer">
        <button
          type="button"
          className={`nav-item ${current === 'settings' ? 'active' : ''}`}
          onClick={() => onNavigate('settings')}
          aria-current={current === 'settings' ? 'page' : undefined}
        >
          <Icon name="settings" size={20} />
          <span>Configurações</span>
        </button>
      </div>
    </aside>
  );
}
