import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { plural } from '../../shared/lib/plural';
import { BookCover } from './BookCover';
import {
  BOOK_SEARCH_UNAVAILABLE,
  searchBooks,
  type BookSearchResult,
} from './bookSearch';

type Status =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'done'; results: BookSearchResult[] }
  | { kind: 'error'; message: string }
  | { kind: 'picked'; title: string };

/**
 * Busca de metadados dentro do formulário do livro. O campo não tem `name`
 * (não entra no `FormData` do livro) e Enter busca em vez de salvar. Escolher
 * um resultado só preenche o formulário; nada é salvo sem “Adicionar livro”.
 */
export function BookSearch({
  initialQuery = '',
  onPick,
  search = searchBooks,
}: {
  initialQuery?: string;
  onPick: (result: BookSearchResult) => void;
  /** Injeção para testes. */
  search?: (query: string) => Promise<BookSearchResult[]>;
}) {
  const id = useId();
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const latest = useRef(0);

  async function run() {
    const text = query.trim();
    if (text.length < 2) {
      setStatus({
        kind: 'error',
        message: 'Digite ao menos 2 caracteres para buscar.',
      });
      return;
    }
    const call = ++latest.current;
    setStatus({ kind: 'loading' });
    try {
      const results = await search(text);
      if (call === latest.current) setStatus({ kind: 'done', results });
    } catch (cause) {
      if (call === latest.current)
        setStatus({
          kind: 'error',
          message:
            cause instanceof Error ? cause.message : BOOK_SEARCH_UNAVAILABLE,
        });
    }
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    void run();
  }
  const message =
    status.kind === 'loading'
      ? 'Buscando…'
      : status.kind === 'error'
        ? status.message
        : status.kind === 'done'
          ? status.results.length
            ? plural(
                status.results.length,
                'resultado encontrado',
                'resultados encontrados',
              )
            : 'Nenhum livro encontrado. Tente outro termo ou preencha manualmente.'
          : status.kind === 'picked'
            ? `Dados de “${status.title}” aplicados. Revise e salve o livro.`
            : '';
  return (
    <div
      className="book-search"
      role="search"
      aria-label="Buscar dados do livro"
    >
      <label className="book-search__label" htmlFor={`${id}-query`}>
        Buscar capa e dados (opcional)
      </label>
      <div className="book-search__bar">
        <input
          id={`${id}-query`}
          type="search"
          value={query}
          maxLength={200}
          placeholder="Título, autor ou ISBN"
          aria-describedby={`${id}-hint ${id}-status`}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          className="filter-button"
          disabled={status.kind === 'loading'}
          onClick={() => void run()}
        >
          Buscar
        </button>
      </div>
      <p className="record-hint" id={`${id}-hint`}>
        Consulta Google Books e Open Library; só o texto da busca é enviado.
      </p>
      <p
        className={status.kind === 'error' ? 'record-error' : 'record-hint'}
        id={`${id}-status`}
        aria-live="polite"
      >
        {message}
      </p>
      {status.kind === 'done' && status.results.length > 0 && (
        <ul className="book-search__results" aria-label="Resultados da busca">
          {status.results.map((result) => {
            const details = [
              result.author,
              result.year,
              result.pages
                ? plural(result.pages, 'página', 'páginas')
                : undefined,
            ].filter(Boolean);
            return (
              <li key={result.key}>
                <BookCover url={result.coverUrl} size="result" />
                <div>
                  <strong>{result.title}</strong>
                  {details.length > 0 && <p>{details.join(' · ')}</p>}
                </div>
                <button
                  type="button"
                  className="filter-button"
                  aria-label={`Usar dados de ${result.title}`}
                  onClick={() => {
                    onPick(result);
                    setStatus({ kind: 'picked', title: result.title });
                  }}
                >
                  Usar
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
