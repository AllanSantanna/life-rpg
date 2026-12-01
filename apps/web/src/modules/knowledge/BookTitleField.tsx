import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { plural } from '../../shared/lib/plural';
import { BookCover } from './BookCover';
import { Field } from '../records/RecordUI';
import { searchBooks, type BookSearchResult } from './bookSearch';

/** Espera depois da última tecla antes de consultar as APIs. */
export const SUGGEST_DELAY = 450;
const MIN_LENGTH = 3;

type Status = 'idle' | 'loading' | 'done' | 'error';

/**
 * Título do livro com sugestões ao digitar (combobox com lista). Depois de uma
 * pausa na digitação, consulta Google Books/Open Library e mostra capa, autor
 * e páginas; escolher uma sugestão preenche o formulário, sem salvar. Só busca
 * quando o jogador digita (abrir a edição de um livro não consulta nada).
 * Setas navegam, Enter escolhe a sugestão ativa e Esc fecha a lista.
 */
export function BookTitleField({
  value,
  onChange,
  onPick,
  search = searchBooks,
}: {
  value: string;
  onChange: (value: string) => void;
  onPick: (result: BookSearchResult) => void;
  /** Injeção para testes. */
  search?: (query: string) => Promise<BookSearchResult[]>;
}) {
  const id = useId();
  const listId = `${id}-suggestions`;
  const [results, setResults] = useState<BookSearchResult[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(0);
  const cache = useRef(new Map<string, BookSearchResult[]>());
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function schedule(text: string) {
    window.clearTimeout(timer.current);
    const query = text.trim();
    const call = ++latest.current;
    if (query.length < MIN_LENGTH) {
      setOpen(false);
      setStatus('idle');
      return;
    }
    timer.current = window.setTimeout(() => {
      const cached = cache.current.get(query.toLocaleLowerCase('pt-BR'));
      if (cached) {
        show(cached);
        return;
      }
      setStatus('loading');
      search(query).then(
        (found) => {
          cache.current.set(query.toLocaleLowerCase('pt-BR'), found);
          if (call === latest.current) show(found);
        },
        () => {
          if (call !== latest.current) return;
          setStatus('error');
          setOpen(false);
        },
      );
    }, SUGGEST_DELAY);
  }
  function show(found: BookSearchResult[]) {
    setResults(found);
    setStatus('done');
    setActive(-1);
    setOpen(found.length > 0);
  }
  function pick(result: BookSearchResult) {
    ++latest.current;
    window.clearTimeout(timer.current);
    onPick(result);
    setOpen(false);
    setStatus('idle');
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!open || !results.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((index) => (index + step + results.length) % results.length);
    } else if (event.key === 'Enter' && active >= 0) {
      // Enter escolhe a sugestão em vez de enviar o formulário do livro.
      event.preventDefault();
      pick(results[active]!);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    }
  }
  const message =
    status === 'loading'
      ? 'Buscando sugestões…'
      : status === 'error'
        ? 'Sugestões indisponíveis agora. Verifique a conexão ou preencha manualmente.'
        : status === 'done'
          ? results.length
            ? plural(results.length, 'sugestão', 'sugestões')
            : 'Nenhuma sugestão. Continue digitando ou preencha manualmente.'
          : '';
  return (
    <div className="book-suggest">
      <Field label="Título do livro">
        <input
          name="title"
          required
          maxLength={200}
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={
            open && active >= 0 ? `${listId}-${active}` : undefined
          }
          aria-describedby={`${id}-status ${id}-hint`}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            schedule(event.target.value);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setOpen(false)}
        />
      </Field>
      <ul
        id={listId}
        role="listbox"
        aria-label="Sugestões de livros"
        className="book-suggest__list"
        hidden={!open}
      >
        {results.map((result, index) => {
          const details = [
            result.author,
            result.year,
            result.pages
              ? plural(result.pages, 'página', 'páginas')
              : undefined,
          ].filter(Boolean);
          return (
            <li
              key={result.key}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // Mantém o foco no campo: o blur fecharia a lista antes do clique.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(result)}
            >
              <BookCover url={result.coverUrl} size="result" />
              <span>
                <strong>{result.title}</strong>
                {details.length > 0 && <small>{details.join(' · ')}</small>}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="record-hint" id={`${id}-status`} aria-live="polite">
        {message}
      </p>
      <p className="record-hint" id={`${id}-hint`}>
        Ao digitar, o app sugere livros com capa do Google Books e do Open
        Library; só o título digitado é enviado.
      </p>
    </div>
  );
}
