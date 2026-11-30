import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createLocalStateStorage,
  type StateStorage,
  type StorageAccess,
} from '../../shared/storage/localStateStorage';

/**
 * Preferências somente de apresentação da interface: exibir ou não os botões
 * globais de Ações rápidas e de Comando por voz. Ficam em chave própria, como
 * `life-rpg:quick-actions` e `life-rpg:whats-new`, fora do `PlayerState`, da
 * validação, das migrações, do IndexedDB e dos backups. Mudar uma preferência
 * não altera registros, XP nem Radar.
 */
export interface InterfaceSettings {
  showQuickActions: boolean;
  showVoiceCommands: boolean;
}
export const INTERFACE_SETTINGS_KEY = 'life-rpg:interface-settings';
export const INTERFACE_SETTINGS_VERSION = 1;
/** Padrão, inclusive para instalações anteriores sem a preferência. */
export const defaultInterfaceSettings: InterfaceSettings = Object.freeze({
  showQuickActions: true,
  showVoiceCommands: true,
});

function isSettings(value: unknown): value is InterfaceSettings {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return false;
  const record = value as Record<string, unknown>;
  return (
    Object.keys(record).length === 2 &&
    typeof record.showQuickActions === 'boolean' &&
    typeof record.showVoiceCommands === 'boolean'
  );
}

export function createInterfaceSettingsStorage(
  access?: StorageAccess,
): StateStorage<InterfaceSettings> {
  return createLocalStateStorage(
    INTERFACE_SETTINGS_KEY,
    INTERFACE_SETTINGS_VERSION,
    isSettings,
    access,
    undefined,
    // Preferência descartável: um valor inválido pode ser substituído.
    { overwriteInvalid: true },
  );
}

/** Ausente, inválido ou inacessível: valores padrão (botões visíveis). */
export function loadInterfaceSettings(
  storage: StateStorage<InterfaceSettings> | null,
): InterfaceSettings {
  try {
    const result = storage?.load();
    return result?.status === 'loaded'
      ? { ...result.data }
      : { ...defaultInterfaceSettings };
  } catch {
    return { ...defaultInterfaceSettings };
  }
}

/**
 * Lê de forma síncrona na montagem (sem piscar os botões no primeiro
 * desenho), aplica cada mudança imediatamente e grava em seguida. Outra aba
 * que altere a preferência é acompanhada pelo evento `storage`. Sem
 * armazenamento disponível, a escolha vale apenas para esta sessão.
 */
export function useInterfaceSettings(given?: StateStorage<InterfaceSettings>) {
  const [storage] = useState(() => {
    try {
      return given ?? createInterfaceSettingsStorage();
    } catch {
      return null;
    }
  });
  const [settings, setSettings] = useState(() =>
    loadInterfaceSettings(storage),
  );
  const [persisted, setPersisted] = useState(true);
  const latest = useRef(settings);
  latest.current = settings;

  useEffect(() => {
    function external(event: StorageEvent) {
      if (event.key !== INTERFACE_SETTINGS_KEY) return;
      setSettings(loadInterfaceSettings(storage));
    }
    window.addEventListener('storage', external);
    return () => window.removeEventListener('storage', external);
  }, [storage]);

  const update = useCallback(
    (patch: Partial<InterfaceSettings>) => {
      const next = { ...latest.current, ...patch };
      latest.current = next;
      setSettings(next);
      let saved = false;
      try {
        saved = storage?.save(next) ?? false;
      } catch {
        saved = false;
      }
      setPersisted(saved);
    },
    [storage],
  );
  return { settings, update, persisted } as const;
}
