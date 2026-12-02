import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ShownToast } from '../hooks/useToast';

/** Tempo visível; com ação, um pouco mais para dar tempo de desfazer. */
const DURATION = 4500;
const DURATION_WITH_ACTION = 7000;
import { Icon } from './Icon';

/**
 * Confirmação visual não bloqueante (toast): aparece no topo da tela, acima
 * do conteúdo e da navegação, com ícone, título, detalhe e ação opcional.
 * Some sozinha; passar o mouse ou focar pausa a contagem. A região é sempre
 * montada (`role="status"`), para o leitor de tela anunciar cada aviso.
 * Erros de formulário continuam no próprio campo (`RecordForm`).
 */
export function FeedbackToast({
  toast,
  onDismiss,
}: {
  toast: ShownToast | null;
  onDismiss: () => void;
}) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!toast || paused) return;
    const timer = window.setTimeout(
      onDismiss,
      toast.action ? DURATION_WITH_ACTION : DURATION,
    );
    return () => window.clearTimeout(timer);
  }, [toast, paused, onDismiss]);
  const icon =
    toast?.tone === 'error'
      ? 'close'
      : toast?.tone === 'celebrate'
        ? 'trophy'
        : 'check';
  // Portal no body: um ancestral com transform/animação tornaria o
  // `position: fixed` relativo à página, e o aviso sairia da tela.
  return createPortal(
    <div
      className="feedback-toast-region"
      role={toast?.tone === 'error' ? 'alert' : 'status'}
      aria-live={toast?.tone === 'error' ? 'assertive' : 'polite'}
    >
      {toast && (
        <div
          key={toast.id}
          className="feedback-toast"
          data-tone={toast.tone}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <span className="feedback-toast__icon" aria-hidden="true">
            <Icon name={icon} size={18} />
          </span>
          <span className="feedback-toast__text">
            <strong>{toast.title}</strong>
            {toast.detail && <span>{toast.detail}</span>}
          </span>
          {toast.action && (
            <button
              type="button"
              className="feedback-toast__action"
              onClick={() => {
                toast.action!.onClick();
              }}
            >
              {toast.action.label}
            </button>
          )}
          <button
            type="button"
            className="feedback-toast__close"
            aria-label="Fechar aviso"
            onClick={onDismiss}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
    </div>,
    document.body,
  );
}
