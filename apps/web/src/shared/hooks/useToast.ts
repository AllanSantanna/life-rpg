import { useCallback, useRef, useState } from 'react';

/** Conteúdo do aviso transitório exibido por `FeedbackToast`. */
export interface ToastContent {
  tone: 'success' | 'celebrate' | 'error';
  /** Frase curta do que aconteceu (“Livro adicionado”). */
  title: string;
  /** Complemento com o dado real (“O nome do vento · 10/200 páginas”). */
  detail?: string | undefined;
  /** Ação opcional, como “Desfazer”. */
  action?: { label: string; onClick: () => void };
}
export interface ShownToast extends ToastContent {
  id: number;
}
/**
 * Estado do aviso transitório. `show` substitui o aviso anterior (só um por
 * vez). Quem chama decide quando a operação terminou de verdade: anuncie
 * sucesso só depois da gravação confirmada (`whenSaved`).
 */
export function useToast(initial: ToastContent | null = null) {
  const sequence = useRef(initial ? 1 : 0);
  const [toast, setToast] = useState<ShownToast | null>(
    initial ? { ...initial, id: 1 } : null,
  );
  const show = useCallback((content: ToastContent) => {
    sequence.current += 1;
    setToast({ ...content, id: sequence.current });
  }, []);
  const dismiss = useCallback(() => setToast(null), []);
  return { toast, show, dismiss };
}
