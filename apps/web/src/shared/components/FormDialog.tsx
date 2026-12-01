import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';
import './FormDialog.css';

/**
 * Primeiro campo a preencher, em ordem de preferência (testados um a um: o
 * campo nomeado vence a ordem no documento). O último item é o fallback
 * genérico, sem o campo interno de validação do CustomDatePicker.
 */
const FIRST_FIELDS = [
  'input[name="hours"], input[name="pages"], input[name="title"], input[name="description"]',
  'input[name="subject"]',
  'input:not([type="hidden"]):not([tabindex="-1"]), [role="combobox"], textarea',
];

/**
 * Janela modal de formulário (top layer nativo), compacta e com rolagem
 * interna; no celular fica no alto da tela, longe do teclado virtual. Foca o
 * primeiro campo a preencher, fecha com Esc ou “Fechar” e bloqueia o
 * fechamento enquanto `busy`. Usada pelas Ações rápidas e pelos registros de
 * Conhecimento. As classes `.quick-dialog*` foram mantidas da origem.
 */
export function FormDialog({
  title,
  busy = false,
  onClose,
  children,
}: {
  title: string;
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (typeof element.showModal === 'function') {
      if (!element.open) element.showModal();
    } else element.setAttribute('open', '');
    const frame = requestAnimationFrame(() => {
      for (const selector of FIRST_FIELDS) {
        const field = element.querySelector<HTMLElement>(selector);
        if (field) return field.focus();
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      if (typeof element.close === 'function' && element.open) element.close();
      else element.removeAttribute('open');
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="quick-dialog"
      aria-label={title}
      aria-busy={busy || undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      {children}
      <button
        type="button"
        className="quick-dialog__close"
        aria-label="Fechar"
        disabled={busy}
        onClick={onClose}
      >
        <Icon name="close" size={18} />
      </button>
    </dialog>
  );
}
