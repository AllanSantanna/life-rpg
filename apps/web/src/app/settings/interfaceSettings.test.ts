import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  createInterfaceSettingsStorage,
  defaultInterfaceSettings,
  INTERFACE_SETTINGS_KEY,
  INTERFACE_SETTINGS_VERSION,
  useInterfaceSettings,
} from './interfaceSettings';

const stored = () =>
  JSON.parse(localStorage.getItem(INTERFACE_SETTINGS_KEY) ?? 'null') as {
    version: number;
    data: unknown;
  } | null;

describe('Preferências da interface', () => {
  it('começa com Ações rápidas e Comando por voz ativados, sem gravar nada', () => {
    const { result } = renderHook(() => useInterfaceSettings());
    expect(result.current.settings).toEqual({
      showQuickActions: true,
      showVoiceCommands: true,
    });
    expect(localStorage.getItem(INTERFACE_SETTINGS_KEY)).toBeNull();
  });

  it('instalação antiga, sem a preferência, mantém os dois botões visíveis', () => {
    localStorage.setItem(
      'life-rpg:quick-actions',
      '{"version":1,"data":{"introSeen":true}}',
    );
    const { result } = renderHook(() => useInterfaceSettings());
    expect(result.current.settings).toEqual(defaultInterfaceSettings);
  });

  it.each([
    ['desativa só Ações rápidas', { showQuickActions: false }, false, true],
    ['desativa só Comando por voz', { showVoiceCommands: false }, true, false],
    [
      'desativa as duas',
      { showQuickActions: false, showVoiceCommands: false },
      false,
      false,
    ],
  ])('%s, aplica na hora e grava versionado', (_, patch, quick, voice) => {
    const { result } = renderHook(() => useInterfaceSettings());
    act(() => result.current.update(patch));
    expect(result.current.settings).toEqual({
      showQuickActions: quick,
      showVoiceCommands: voice,
    });
    expect(stored()).toEqual({
      version: INTERFACE_SETTINGS_VERSION,
      data: { showQuickActions: quick, showVoiceCommands: voice },
    });
    expect(result.current.persisted).toBe(true);
  });

  it('reativa cada botão de forma independente', () => {
    const { result } = renderHook(() => useInterfaceSettings());
    act(() =>
      result.current.update({
        showQuickActions: false,
        showVoiceCommands: false,
      }),
    );
    act(() => result.current.update({ showQuickActions: true }));
    expect(result.current.settings).toEqual({
      showQuickActions: true,
      showVoiceCommands: false,
    });
    act(() => result.current.update({ showVoiceCommands: true }));
    expect(result.current.settings).toEqual(defaultInterfaceSettings);
  });

  it('mantém a escolha ao recarregar e ao reiniciar o aplicativo', () => {
    const first = renderHook(() => useInterfaceSettings());
    act(() => first.result.current.update({ showVoiceCommands: false }));
    first.unmount();
    // Nova montagem lê o mesmo armazenamento (recarga ou nova abertura da PWA).
    const second = renderHook(() => useInterfaceSettings());
    expect(second.result.current.settings).toEqual({
      showQuickActions: true,
      showVoiceCommands: false,
    });
  });

  it.each([
    ['JSON quebrado', '{oops'],
    [
      'tipo errado',
      '{"version":1,"data":{"showQuickActions":"no","showVoiceCommands":true}}',
    ],
    ['campo ausente', '{"version":1,"data":{"showQuickActions":false}}'],
    [
      'campo extra',
      '{"version":1,"data":{"showQuickActions":false,"showVoiceCommands":false,"x":1}}',
    ],
    ['lista', '{"version":1,"data":[]}'],
  ])(
    'recupera de preferência inválida (%s) com o padrão e a substitui ao salvar',
    (_, raw) => {
      localStorage.setItem(INTERFACE_SETTINGS_KEY, raw);
      const { result } = renderHook(() => useInterfaceSettings());
      expect(result.current.settings).toEqual(defaultInterfaceSettings);
      act(() => result.current.update({ showQuickActions: false }));
      expect(stored()?.data).toEqual({
        showQuickActions: false,
        showVoiceCommands: true,
      });
    },
  );

  it('não sobrescreve preferência de versão futura nem outras chaves', () => {
    const future = '{"version":99,"data":{"novo":true}}';
    localStorage.setItem(INTERFACE_SETTINGS_KEY, future);
    localStorage.setItem('life-rpg:statistics-view', 'outra');
    const { result } = renderHook(() => useInterfaceSettings());
    expect(result.current.settings).toEqual(defaultInterfaceSettings);
    act(() => result.current.update({ showVoiceCommands: false }));
    // Aplica nesta sessão, avisa que não gravou e preserva o conteúdo.
    expect(result.current.settings.showVoiceCommands).toBe(false);
    expect(result.current.persisted).toBe(false);
    expect(localStorage.getItem(INTERFACE_SETTINGS_KEY)).toBe(future);
    expect(localStorage.getItem('life-rpg:statistics-view')).toBe('outra');
  });

  it('sem armazenamento acessível, funciona só na sessão', () => {
    const storage = createInterfaceSettingsStorage(() => {
      throw new Error('bloqueado');
    });
    const { result } = renderHook(() => useInterfaceSettings(storage));
    expect(result.current.settings).toEqual(defaultInterfaceSettings);
    act(() => result.current.update({ showQuickActions: false }));
    expect(result.current.settings.showQuickActions).toBe(false);
    expect(result.current.persisted).toBe(false);
  });

  it('acompanha a mudança feita em outra aba', () => {
    const { result } = renderHook(() => useInterfaceSettings());
    const raw = JSON.stringify({
      version: INTERFACE_SETTINGS_VERSION,
      data: { showQuickActions: false, showVoiceCommands: true },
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
    expect(result.current.settings.showQuickActions).toBe(false);
  });
});
