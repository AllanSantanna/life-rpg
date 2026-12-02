import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PAST_SHELF_PAGE, PastReads } from './PastReads';
import type { PastRead } from './types';

afterEach(cleanup);

describe('Livros de anos anteriores', () => {
  it('mostra um ano por vez e as capas do ano aos poucos', () => {
    const pastReads: PastRead[] = [
      ...Array.from({ length: PAST_SHELF_PAGE + 2 }, (_, index) => ({
        id: `a${index}`,
        year: 2024,
        title: `Livro ${index}`,
      })),
      { id: 'b', year: 2020, title: 'Antigo' },
    ];
    render(
      <PastReads
        pastReads={pastReads}
        today="2026-11-13"
        run={vi.fn(() => null)}
      />,
    );
    const year = within(screen.getByRole('region', { name: 'Lidos em 2024' }));
    expect(year.getAllByRole('listitem')).toHaveLength(PAST_SHELF_PAGE);
    fireEvent.click(
      year.getByRole('button', {
        name: 'Mostrar mais livros de 2024 (2 restantes)',
      }),
    );
    expect(year.getAllByRole('listitem')).toHaveLength(PAST_SHELF_PAGE + 2);
    expect(screen.queryByText('Antigo')).toBeNull();
    // Botões em ordem cronológica; o ano mais recente começa aberto.
    expect(
      within(screen.getByRole('group', { name: 'Escolher ano' }))
        .getAllByRole('button')
        .map((item) => item.textContent),
    ).toEqual(['2020', '2024']);
    fireEvent.click(screen.getByRole('button', { name: '2020' }));
    expect(screen.queryByRole('region', { name: 'Lidos em 2024' })).toBeNull();
    expect(
      screen.getByRole('region', { name: 'Lidos em 2020' }),
    ).toHaveTextContent('Antigo');
  });
});
