import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import {
  createInitialPlayerState,
  PLAYER_STORAGE_KEY,
  PLAYER_STORAGE_VERSION,
} from '../playerState';
import { QUICK_ACTIONS_KEY } from '../quick/quickActionsPreference';
import type { SpeechRecognitionLike } from '../../modules/voice-commands/recognition';
import {
  INTERFACE_SETTINGS_KEY,
  INTERFACE_SETTINGS_VERSION,
} from './interfaceSettings';

/**
 * Configurações pela interface completa, com dados sintéticos. O jsdom não
 * calcula layout: medidas, centralização e áreas seguras são conferidas na
 * auditoria visual (Playwright).
 */
afterEach(() => {
  cleanup();
  delete (window as { SpeechRecognition?: unknown }).SpeechRecognition;
});

class FakeRecognition implements SpeechRecognitionLike {
  static instances: FakeRecognition[] = [];
  lang = '';
  continuous = true;
  interimResults = true;
  maxAlternatives = 5;
  onstart: SpeechRecognitionLike['onstart'] = null;
  onresult: SpeechRecognitionLike['onresult'] = null;
  onerror: SpeechRecognitionLike['onerror'] = null;
  onend: SpeechRecognitionLike['onend'] = null;
  aborted = false;
  constructor() {
    FakeRecognition.instances.push(this);
  }
  start() {}
  stop() {
    this.onend?.();
  }
  abort() {
    this.aborted = true;
    this.onerror?.({ error: 'aborted' });
    this.onend?.();
  }
}

function seed(settings?: {
  showQuickActions: boolean;
  showVoiceCommands: boolean;
}) {
  const state = createInitialPlayerState();
  localStorage.setItem(
    PLAYER_STORAGE_KEY,
    JSON.stringify({ version: PLAYER_STORAGE_VERSION, data: state }),
  );
  localStorage.setItem(
    QUICK_ACTIONS_KEY,
    JSON.stringify({ version: 1, data: { introSeen: true } }),
  );
  if (settings)
    localStorage.setItem(
      INTERFACE_SETTINGS_KEY,
      JSON.stringify({ version: INTERFACE_SETTINGS_VERSION, data: settings }),
    );
}
const mainNav = () =>
  within(screen.getByRole('navigation', { name: 'Navegação principal' }));
const quick = () =>
  screen.queryByRole('button', { name: 'Abrir ações rápidas' });
const mic = () => screen.queryByRole('button', { name: 'Comando por voz' });
const group = () => document.querySelector('.global-actions');
const main = () => document.getElementById('main')!;
/** Item do rodapé da navegação lateral (fora da navegação principal). */
const sidebarSettings = () =>
  within(document.querySelector<HTMLElement>('.sidebar-footer')!).getByRole(
    'button',
    { name: 'Configurações' },
  );
const toggle = (name: string) => screen.getByRole('switch', { name });
function openSettings() {
  fireEvent.click(sidebarSettings());
  expect(
    screen.getByRole('heading', { level: 1, name: 'Configurações' }),
  ).toBeInTheDocument();
}

describe('Acesso às Configurações', () => {
  it('fica no Perfil (celular) e volta ao Perfil, sem sexta aba', () => {
    seed();
    window.history.replaceState(null, '', '/perfil');
    render(<App />);
    expect(
      mainNav()
        .getAllByRole('button')
        .map((button) => button.querySelector('span')?.textContent),
    ).toEqual(['Início', 'Quests', 'Estatísticas', 'Pilares', 'Perfil']);
    const entry = screen.getByRole('button', {
      name: 'Configurações',
      description: 'Interface, pilares e backup dos dados',
    });
    expect(entry.querySelector('path')).toBeInTheDocument();
    // Demais elementos do Perfil preservados.
    expect(
      screen.getByRole('textbox', { name: 'Nome do jogador' }),
    ).toBeInTheDocument();
    fireEvent.click(entry);
    expect(window.location.pathname).toBe('/configuracoes');
    expect(
      screen.getByText('Personalize sua experiência e gerencie seus dados.'),
    ).toBeInTheDocument();
    // Barra inferior: Perfil destacado como seção de origem.
    const profile = mainNav().getByRole('button', { name: 'Perfil' });
    expect(profile).toHaveClass('active');
    expect(profile).toHaveAttribute('data-settings-parent', 'true');
    expect(profile).not.toHaveAttribute('aria-current');
    fireEvent.click(screen.getByRole('button', { name: 'Voltar ao Perfil' }));
    expect(window.location.pathname).toBe('/perfil');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Seu personagem' }),
    ).toBeInTheDocument();
  });

  it('fica no rodapé da navegação lateral, com engrenagem e seção ativa', () => {
    seed();
    window.history.replaceState(null, '', '/');
    render(<App />);
    const button = sidebarSettings();
    expect(button.querySelector('svg')).toHaveAttribute('width', '20');
    expect(button).not.toHaveAttribute('aria-current');
    // Depois do grupo de Ações rápidas, no fim da navegação lateral.
    const sidebar = document.querySelector('.sidebar')!;
    expect(sidebar.lastElementChild).toHaveClass('sidebar-footer');
    fireEvent.click(button);
    expect(sidebarSettings()).toHaveAttribute('aria-current', 'page');
    expect(
      mainNav().getByRole('button', { name: 'Perfil' }),
    ).not.toHaveAttribute('aria-current');
    fireEvent.click(mainNav().getByRole('button', { name: 'Quests' }));
    expect(sidebarSettings()).not.toHaveAttribute('aria-current');
    expect(window.location.pathname).toBe('/quests');
  });

  it('abre diretamente pela URL e mantém a página ao recarregar', () => {
    seed();
    window.history.replaceState(null, '', '/configuracoes');
    const app = render(<App />);
    expect(toggle('Mostrar Ações Rápidas')).toBeChecked();
    app.unmount();
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Configurações' }),
    ).toBeInTheDocument();
  });

  it('continua acessível com os dois botões desativados', () => {
    seed({ showQuickActions: false, showVoiceCommands: false });
    window.history.replaceState(null, '', '/perfil');
    render(<App />);
    expect(group()).toBeNull();
    expect(
      screen.getByRole('button', {
        name: 'Configurações',
        description: 'Interface, pilares e backup dos dados',
      }),
    ).toBeInTheDocument();
    openSettings();
    expect(toggle('Mostrar Ações Rápidas')).not.toBeChecked();
    expect(toggle('Mostrar Comando por Voz')).not.toBeChecked();
  });
});

describe('Botões globais conforme as preferências', () => {
  it('por padrão mostra o “+” e o microfone lado a lado', () => {
    seed();
    window.history.replaceState(null, '', '/');
    render(<App />);
    expect(group()?.children).toHaveLength(2);
    expect(quick()).toBeInTheDocument();
    expect(mic()).toBeInTheDocument();
    expect(main()).toHaveClass('pb-44');
  });

  it.each([
    ['Mostrar Ações Rápidas', false, true],
    ['Mostrar Comando por Voz', true, false],
  ])('desativar “%s” oculta só o botão correspondente', (name, q, v) => {
    seed();
    window.history.replaceState(null, '', '/');
    render(<App />);
    openSettings();
    const before = localStorage.getItem(PLAYER_STORAGE_KEY);
    fireEvent.click(toggle(name));
    expect(toggle(name)).not.toBeChecked();
    expect(!!quick()).toBe(q);
    expect(!!mic()).toBe(v);
    // Um único botão no grupo (centralizado pelo próprio grupo).
    expect(group()?.children).toHaveLength(1);
    // Preferência visual não toca nos registros (nem XP, nem Radar).
    expect(localStorage.getItem(PLAYER_STORAGE_KEY)).toBe(before);
    // Reativar devolve o botão.
    fireEvent.click(toggle(name));
    expect(quick()).toBeInTheDocument();
    expect(mic()).toBeInTheDocument();
  });

  it('com os dois desativados não monta o grupo nem reserva espaço', () => {
    seed();
    window.history.replaceState(null, '', '/');
    render(<App />);
    openSettings();
    fireEvent.click(toggle('Mostrar Ações Rápidas'));
    fireEvent.click(toggle('Mostrar Comando por Voz'));
    expect(group()).toBeNull();
    expect(main()).toHaveClass('pb-28');
    // O Início no celular tem padding próprio; o atributo ajusta o mesmo valor.
    expect(document.querySelector('.app-shell')).toHaveAttribute(
      'data-floating-actions',
      'none',
    );
    expect(main()).not.toHaveClass('pb-44');
  });

  it('mantém as escolhas ao reiniciar o aplicativo', () => {
    seed();
    window.history.replaceState(null, '', '/configuracoes');
    const app = render(<App />);
    fireEvent.click(toggle('Mostrar Comando por Voz'));
    app.unmount();
    render(<App />);
    expect(quick()).toBeInTheDocument();
    expect(mic()).toBeNull();
    expect(toggle('Mostrar Comando por Voz')).not.toBeChecked();
  });

  it('o rótulo inteiro alterna o interruptor uma única vez', () => {
    seed();
    window.history.replaceState(null, '', '/configuracoes');
    render(<App />);
    fireEvent.click(screen.getByText('Mostrar Ações Rápidas'));
    expect(toggle('Mostrar Ações Rápidas')).not.toBeChecked();
    expect(toggle('Mostrar Ações Rápidas')).toHaveAccessibleDescription(
      'Exibir o botão de acesso rápido às atividades.',
    );
  });

  it('sem Ações rápidas, o diálogo de voz não oferece abri-las', () => {
    seed({ showQuickActions: false, showVoiceCommands: true });
    window.history.replaceState(null, '', '/');
    render(<App />);
    fireEvent.click(mic()!);
    // Sem Web Speech API no jsdom: mensagem de indisponibilidade.
    expect(
      screen.queryByRole('button', { name: 'Abrir ações rápidas' }),
    ).toBeNull();
  });

  it('desativar o Comando por voz em outra aba encerra a escuta sem gravar', () => {
    FakeRecognition.instances = [];
    (window as { SpeechRecognition?: unknown }).SpeechRecognition =
      FakeRecognition;
    seed();
    window.history.replaceState(null, '', '/');
    render(<App />);
    const before = localStorage.getItem(PLAYER_STORAGE_KEY);
    fireEvent.click(mic()!);
    const recognition = FakeRecognition.instances.at(-1)!;
    act(() => recognition.onstart?.());
    expect(document.querySelector('dialog.voice-dialog')).not.toBeNull();
    const raw = JSON.stringify({
      version: INTERFACE_SETTINGS_VERSION,
      data: { showQuickActions: true, showVoiceCommands: false },
    });
    localStorage.setItem(INTERFACE_SETTINGS_KEY, raw);
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: INTERFACE_SETTINGS_KEY,
          newValue: raw,
        }),
      );
    });
    expect(recognition.aborted).toBe(true);
    expect(mic()).toBeNull();
    expect(document.querySelector('dialog.voice-dialog')).toBeNull();
    expect(localStorage.getItem(PLAYER_STORAGE_KEY)).toBe(before);
  });
});
