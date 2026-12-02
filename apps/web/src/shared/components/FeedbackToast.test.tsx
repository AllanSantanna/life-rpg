import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useToast, type ToastContent } from '../hooks/useToast';
import { FeedbackToast } from './FeedbackToast';

afterEach(cleanup);

function Harness({ content }: { content: ToastContent }) {
  const { toast, show, dismiss } = useToast();
  return (
    <>
      <button type="button" onClick={() => show(content)}>
        Mostrar
      </button>
      <FeedbackToast toast={toast} onDismiss={dismiss} />
    </>
  );
}

describe('FeedbackToast', () => {
  it('anuncia, some sozinho e pausa enquanto o mouse está sobre o aviso', () => {
    vi.useFakeTimers();
    render(
      <Harness
        content={{ tone: 'success', title: 'Livro adicionado', detail: '“X”' }}
      />,
    );
    const region = screen.getByRole('status');
    expect(region).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar' }));
    expect(region).toHaveTextContent('Livro adicionado“X”');
    const toast = region.querySelector('.feedback-toast')!;
    fireEvent.mouseEnter(toast);
    act(() => vi.advanceTimersByTime(10000));
    expect(region).toHaveTextContent('Livro adicionado');
    fireEvent.mouseLeave(toast);
    act(() => vi.advanceTimersByTime(4500));
    expect(region).toBeEmptyDOMElement();
  });
  it('oferece a ação e o fechamento; erro é anunciado como alerta', () => {
    const onClick = vi.fn();
    const { unmount } = render(
      <Harness
        content={{
          tone: 'success',
          title: 'Registrado',
          action: { label: 'Desfazer', onClick },
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(onClick).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar aviso' }));
    expect(screen.queryByText('Registrado')).toBeNull();
    unmount();
    render(
      <Harness content={{ tone: 'error', title: 'Alteração não salva' }} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Alteração não salva');
  });
});
