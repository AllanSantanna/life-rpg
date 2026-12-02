import { fireEvent, screen } from '@testing-library/react';

const named = (title: string) =>
  new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( \\(\\d+\\))?$`);

/**
 * Abre uma seção `Disclosure` pelo título (com ou sem a contagem “(N)”) e
 * devolve a região. Históricos dos pilares começam recolhidos.
 */
export function expandSection(title: string) {
  const button = screen.getByRole('button', { name: named(title) });
  if (button.getAttribute('aria-expanded') !== 'true') fireEvent.click(button);
  return screen.getByRole('region', { name: named(title) });
}
