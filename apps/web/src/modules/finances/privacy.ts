import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  createLocalStateStorage,
  type StateStorage,
  type StorageAccess,
} from '../../shared/storage/localStateStorage';
import { formatCurrency } from './monetary';

/**
 * Modo privacidade de Finanças: oculta os valores na tela, sem alterar
 * registros, cálculos, XP ou Radar. Formulários de edição e mensagens de
 * erro continuam com os valores reais, pois a pessoa os abriu de propósito.
 */
export const HIDDEN_AMOUNT = '••••';
export const FINANCE_PRIVACY_KEY = 'life-rpg:finance-privacy';
const FINANCE_PRIVACY_VERSION = 1;

interface FinancePrivacyPreference {
  hidden: boolean;
}
function isPreference(value: unknown): value is FinancePrivacyPreference {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === 1 &&
    typeof (value as Record<string, unknown>).hidden === 'boolean'
  );
}

/** Preferência descartável em chave própria, fora do `PlayerState` e dos backups. */
export function createFinancePrivacyStorage(
  access?: StorageAccess,
): StateStorage<FinancePrivacyPreference> {
  return createLocalStateStorage(
    FINANCE_PRIVACY_KEY,
    FINANCE_PRIVACY_VERSION,
    isPreference,
    access,
    undefined,
    { overwriteInvalid: true },
  );
}

function loadHidden(storage: StateStorage<FinancePrivacyPreference> | null) {
  try {
    const result = storage?.load();
    return result?.status === 'loaded' ? result.data.hidden : false;
  } catch {
    return false;
  }
}

/**
 * Lê a escolha na montagem (sem exibir valores por um instante), grava cada
 * alteração e acompanha outras abas. Sem armazenamento, vale só nesta sessão.
 */
export function useFinancePrivacyPreference(
  given?: StateStorage<FinancePrivacyPreference>,
) {
  const [storage] = useState(() => {
    try {
      return given ?? createFinancePrivacyStorage();
    } catch {
      return null;
    }
  });
  const [hidden, setHidden] = useState(() => loadHidden(storage));
  useEffect(() => {
    function external(event: StorageEvent) {
      if (event.key === FINANCE_PRIVACY_KEY) setHidden(loadHidden(storage));
    }
    window.addEventListener('storage', external);
    return () => window.removeEventListener('storage', external);
  }, [storage]);
  const toggle = useCallback(() => {
    setHidden((current) => {
      const next = !current;
      try {
        storage?.save({ hidden: next });
      } catch {
        // Sem armazenamento: a escolha vale apenas nesta sessão.
      }
      return next;
    });
  }, [storage]);
  return { hidden, toggle } as const;
}

/** Contexto do modo privacidade; o provedor fica em `PrivacyToggle.tsx`. */
export const FinancePrivacyContext = createContext(false);

/** `true` quando os valores de Finanças estão ocultos. */
export function useFinancePrivacy() {
  return useContext(FinancePrivacyContext);
}

/** Texto de um valor oculto, com o símbolo da moeda e sem dígitos. */
export function hiddenAmount(currency: 'BRL' | 'USD' = 'BRL') {
  return `${currency === 'USD' ? 'US$' : 'R$'} ${HIDDEN_AMOUNT}`;
}

/**
 * Formatador de valores para exibição em Finanças. Com a privacidade ativa,
 * devolve `R$ ••••`, sem sinal nem quantidade de dígitos.
 */
export function useMoney() {
  const hidden = useFinancePrivacy();
  return useCallback(
    (cents: number, currency: 'BRL' | 'USD' = 'BRL') =>
      hidden ? hiddenAmount(currency) : formatCurrency(cents, currency),
    [hidden],
  );
}
