import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CompletedBooks, COMPLETED_PAGE_SIZE } from './CompletedBooks';
import type { Book, ReadingEntry } from './types';

afterEach(cleanup);

describe('Livros concluídos', () => {
  it('lista compacta do mais recente ao mais antigo, aos poucos', () => {
    const total = COMPLETED_PAGE_SIZE + 2;
    const books: Book[] = Array.from({ length: total }, (_, index) => ({
      id: `b${index}`,
      title: `Livro ${index}`,
      totalPages: 10,
    }));
    const readings: ReadingEntry[] = books.map((book, index) => ({
      id: `r${index}`,
      bookId: book.id,
      pages: 10,
      date: `2026-01-${String(index + 1).padStart(2, '0')}`,
    }));
    const onEditBook = vi.fn();
    render(
      <CompletedBooks
        books={[...books, { id: 'x', title: 'Em andamento', totalPages: 99 }]}
        readings={readings}
        highlight={null}
        run={vi.fn(() => null)}
        onEditBook={onEditBook}
      />,
    );
    const region = within(
      screen.getByRole('region', { name: 'Livros concluídos' }),
    );
    const titles = () =>
      region
        .getAllByRole('listitem')
        .map((item) => item.querySelector('strong')?.textContent);
    expect(titles()).toHaveLength(COMPLETED_PAGE_SIZE);
    expect(titles()[0]).toBe(`Livro ${total - 1}`);
    expect(region.getByText('Concluído em 12/01/2026')).toBeInTheDocument();
    expect(region.queryByText('Em andamento')).toBeNull();
    fireEvent.click(
      region.getByRole('button', { name: 'Mostrar mais livros (2 restantes)' }),
    );
    expect(titles()).toHaveLength(total);
    expect(titles().at(-1)).toBe('Livro 0');
    fireEvent.click(region.getByRole('button', { name: 'Ações de Livro 0' }));
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Editar livro Livro 0' }),
    );
    expect(onEditBook).toHaveBeenCalledWith('b0');
  });
});
