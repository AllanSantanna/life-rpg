import '@testing-library/jest-dom/vitest';

import { afterEach, beforeEach, vi } from 'vitest';

// A busca de livros sugere títulos ao digitar. Nos testes, as APIs públicas
// de livros respondem como sem rede, salvo quando o teste simula `fetch`
// (vi.stubGlobal); as demais chamadas seguem o comportamento anterior.
const originalFetch = globalThis.fetch;
globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) =>
  /googleapis\.com\/books|openlibrary\.org/.test(String(input))
    ? Promise.reject(new TypeError('Rede desativada nos testes.'))
    : originalFetch(input, init)) as typeof fetch;

// Component suites use a synchronous storage boundary, not a hook mock.
// Native transactions, async hydration and cross-tab races have separate
// Chromium integration coverage in the persistence/PWA audit.
vi.mock('../app/playerRepository', async () => {
  const { createLocalStateStorage } =
    await import('../shared/storage/localStateStorage');
  const {
    PLAYER_STORAGE_KEY,
    PLAYER_STORAGE_VERSION,
    isPlayerState,
    migratePlayerState,
  } = await import('../app/playerState');
  const { createBackup, listBackups } =
    await import('../shared/storage/backups');
  const base = createLocalStateStorage(
    PLAYER_STORAGE_KEY,
    PLAYER_STORAGE_VERSION,
    isPlayerState,
    undefined,
    migratePlayerState,
  );
  return {
    browserPlayerStorage: {
      ...base,
      copies: {
        listCopies: () => listBackups(localStorage, PLAYER_STORAGE_KEY),
        readCopy: (key: string) => localStorage.getItem(key),
      },
      write: (
        data: Parameters<typeof base.write>[0],
        expected: string | null,
        options?: { replaceProtected?: boolean },
      ) => {
        if (
          options?.replaceProtected &&
          localStorage.getItem(PLAYER_STORAGE_KEY) === expected &&
          expected !== null
        )
          createBackup(localStorage, PLAYER_STORAGE_KEY, expected);
        return base.write(data, expected, options);
      },
      restore: (key: string, expected: string | null) => {
        const raw = localStorage.getItem(key),
          current = localStorage.getItem(PLAYER_STORAGE_KEY);
        if (current !== expected) return { status: 'conflict' as const };
        if (raw === null) return { status: 'failed' as const };
        if (current !== null)
          createBackup(localStorage, PLAYER_STORAGE_KEY, current);
        localStorage.setItem(PLAYER_STORAGE_KEY, raw);
        return { status: 'saved' as const, raw };
      },
      importBackup: (
        data: Parameters<typeof base.write>[0],
        expected: string | null,
      ) => {
        const current = localStorage.getItem(PLAYER_STORAGE_KEY);
        if (current !== expected) return { status: 'conflict' as const };
        if (!isPlayerState(data)) return { status: 'failed' as const };
        try {
          if (current !== null)
            createBackup(localStorage, PLAYER_STORAGE_KEY, current);
          return base.write(data, expected, { replaceProtected: true });
        } catch {
          return { status: 'failed' as const };
        }
      },
    },
  };
});

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 10, 13, 12));
  window.localStorage.clear();
  // Novidades da versão: as suítes começam com uma versão posterior a qualquer
  // entrada do catálogo já apresentada, para a janela automática não interferir.
  // Os testes da janela (app/whats-new) removem esta chave.
  window.localStorage.setItem(
    'life-rpg:whats-new',
    JSON.stringify({ version: 1, data: { seen: '9999-12-31' } }),
  );
  window.history.replaceState(null, '', '/');
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});
