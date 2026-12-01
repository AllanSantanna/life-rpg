import { useRef, useState } from 'react';
import { ActionMenu } from '../../shared/components/ActionMenu';
import { ConfirmAction } from '../../shared/components/ConfirmAction';
import { Icon } from '../../shared/components/Icon';
import { Empty } from '../records/RecordUI';
import { displayDate } from '../records/dates';
import type { RecordCommand } from '../records/types';
import { BookCover } from './BookCover';
import { bookFinishedOn, bookProgress } from './calculations';
import { bookRemovalDetail } from './feedback';
import { bookFormatLabels, type Book, type ReadingEntry } from './types';

/** Livros mostrados por vez; “Mostrar mais livros” acrescenta o mesmo tanto. */
export const COMPLETED_PAGE_SIZE = 10;

/**
 * Livros concluídos em linhas compactas: capa pequena, título, autor/versão e
 * data de conclusão, do mais recente para o mais antigo. Editar e remover
 * ficam no menu “Ações” (remover abre a confirmação oficial na linha).
 */
export function CompletedBooks({
  books,
  readings,
  highlight,
  run,
  onEditBook,
}: {
  books: readonly Book[];
  readings: readonly ReadingEntry[];
  highlight: string | null;
  run: (command: RecordCommand) => string | null;
  onEditBook?: ((id: string) => void) | undefined;
}) {
  const [shown, setShown] = useState(COMPLETED_PAGE_SIZE);
  const [confirming, setConfirming] = useState<string | null>(null);
  const rows = useRef(new Map<string, HTMLLIElement>());
  const completed = books
    .filter((book) => bookProgress(book, readings).completed)
    .map((book) => ({ book, finished: bookFinishedOn(book, readings) }))
    // Sem data (concluído antes de existir a conclusão exata) vai ao fim.
    .sort((a, b) => (b.finished ?? '').localeCompare(a.finished ?? ''));
  const visible = completed.slice(0, shown);

  function closeConfirm(id: string) {
    setConfirming(null);
    requestAnimationFrame(() =>
      rows.current
        .get(id)
        ?.querySelector<HTMLElement>('.knowledge-timeline__menu button')
        ?.focus(),
    );
  }
  return (
    <section aria-label="Livros concluídos">
      {completed.length ? (
        <ul className="knowledge-timeline__list">
          {visible.map(({ book, finished }) => {
            const details = [
              book.author,
              book.edition,
              book.format ? bookFormatLabels[book.format] : null,
            ]
              .filter(Boolean)
              .join(' · ');
            const count = readings.filter(
              (entry) => entry.bookId === book.id,
            ).length;
            return (
              <li
                key={book.id}
                ref={(element) => {
                  if (element) rows.current.set(book.id, element);
                  else rows.current.delete(book.id);
                }}
                className="knowledge-timeline__item"
                data-highlighted={highlight === book.id || undefined}
              >
                <BookCover url={book.coverUrl} size="thumb" />
                <div className="knowledge-timeline__text">
                  <strong>{book.title}</strong>
                  {details && <p>{details}</p>}
                  <p className="knowledge-timeline__finished">
                    <Icon name="trophy" size={14} />
                    {finished
                      ? `Concluído em ${displayDate(finished)}`
                      : 'Concluído'}
                  </p>
                  {book.notes && (
                    <details className="book-row__notes">
                      <summary>Anotações e aprendizados</summary>
                      <p>{book.notes}</p>
                    </details>
                  )}
                </div>
                {confirming === book.id ? (
                  <div className="knowledge-timeline__confirm">
                    <ConfirmAction
                      startOpen
                      label="Remover"
                      ariaLabel={`Remover livro ${book.title}`}
                      confirmLabel="Confirmar remoção"
                      detail={bookRemovalDetail(book.title, count)}
                      onConfirm={() => run({ type: 'deleteBook', id: book.id })}
                      onClose={() => closeConfirm(book.id)}
                    />
                  </div>
                ) : (
                  <div className="knowledge-timeline__menu">
                    <ActionMenu
                      label="Ações"
                      accessibleLabel={`Ações de ${book.title}`}
                      items={[
                        ...(onEditBook
                          ? [
                              {
                                id: 'edit',
                                label: 'Editar livro',
                                accessibleLabel: `Editar livro ${book.title}`,
                                icon: 'edit' as const,
                                onSelect: () => onEditBook(book.id),
                              },
                            ]
                          : []),
                        {
                          id: 'delete',
                          label: 'Remover',
                          accessibleLabel: `Remover livro ${book.title}`,
                          icon: 'trash' as const,
                          onSelect: () => setConfirming(book.id),
                        },
                      ]}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>Os livros finalizados ficarão guardados aqui.</Empty>
      )}
      {completed.length > visible.length && (
        <button
          type="button"
          className="filter-button knowledge-timeline__more"
          onClick={() => setShown((value) => value + COMPLETED_PAGE_SIZE)}
        >
          Mostrar mais livros ({completed.length - visible.length} restantes)
        </button>
      )}
    </section>
  );
}
