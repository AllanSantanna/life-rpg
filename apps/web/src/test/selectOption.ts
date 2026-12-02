import { fireEvent, screen, within } from '@testing-library/react';

/** Seleciona pelo rótulo visível, como nas interações do usuário. */
export function selectOption(control: HTMLElement, label: string) {
  fireEvent.click(control);
  fireEvent.click(screen.getByRole('option', { name: label }));
}

/** Preenche pelo campo de digitação do calendário, mantendo os valores ISO dos testes. */
/** Painel aberto pelo campo (via `aria-controls`), mesmo dentro de outra janela. */
function panelOf(control: HTMLElement) {
  const id = control.getAttribute('aria-controls');
  return (id && document.getElementById(id)) || screen.getByRole('dialog');
}

export function selectDate(control: HTMLElement, value: string) {
  fireEvent.click(control);
  const calendar = panelOf(control);
  fireEvent.change(
    within(calendar).getByRole('textbox', { name: /^Digitar (data|mês|ano)$/ }),
    { target: { value } },
  );
  fireEvent.click(within(calendar).getByRole('button', { name: 'Aplicar' }));
}

/** Preenche pelo campo de digitação do seletor de horário ("" usa Limpar). */
export function selectTime(control: HTMLElement, value: string) {
  fireEvent.click(control);
  const panel = panelOf(control);
  if (!value) {
    fireEvent.click(within(panel).getByRole('button', { name: 'Limpar' }));
    return;
  }
  fireEvent.change(
    within(panel).getByRole('textbox', {
      name: /^Digitar (horário|duração)$/,
    }),
    { target: { value } },
  );
  fireEvent.click(within(panel).getByRole('button', { name: 'Aplicar' }));
}
