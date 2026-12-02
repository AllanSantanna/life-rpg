import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from '../../shared/components/Icon';
import { plural } from '../../shared/lib/plural';
import { Field } from '../records/RecordUI';
import { BookCover } from './BookCover';
import { searchCovers, type BookSearchResult } from './bookSearch';

type Status = 'idle' | 'loading' | 'done' | 'error';

/**
 * “Procurar capa” na edição do livro: para quando o cadastro não achou capa
 * (ou achou a errada). Abre uma busca já preenchida com título e autor,
 * consulta Google Books e Open Library e mostra só as capas encontradas.
 * Escolher uma capa apenas a coloca no formulário; ela é gravada ao salvar o
 * livro. Fica dentro do formulário do livro, por isso Enter no campo de busca
 * busca em vez de enviar o formulário.
 */
export function CoverSearch({
  defaultQuery,
  current,
  onChoose,
  search = searchCovers,
}: {
  defaultQuery: string;
  /** Capa escolhida no formulário (para marcar a opção ativa). */
  current: string;
  onChoose: (url: string) => void;
  /** Injeção para testes. */
  search?: (query: string) => Promise<BookSearchResult[]>;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(defaultQuery);
  const [results, setResults] = useState<BookSearchResult[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const latest = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  function find(text: string) {
    const call = ++latest.current;
    if (text.trim().length < 2) {
      setResults([]);
      setStatus('idle');
      return;
    }
    setStatus('loading');
    search(text).then(
      (found) => {
        if (call !== latest.current) return;
        setResults(found);
        setStatus('done');
      },
      () => {
        if (call !== latest.current) return;
        setResults([]);
        setStatus('error');
      },
    );
  }
  function start() {
    setOpen(true);
    find(query);
  }
  function close() {
    ++latest.current;
    setOpen(false);
  }
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return;
    // Enter busca capas em vez de salvar o livro.
    event.preventDefault();
    find(query);
  }
  const message =
    status === 'loading'
      ? 'Buscando capas…'
      : status === 'error'
        ? 'Não foi possível buscar capas agora. Verifique a conexão e tente de novo.'
        : status === 'done'
          ? results.length
            ? `${plural(results.length, 'capa encontrada', 'capas encontradas')}. Escolha uma e salve o livro.`
            : 'Nenhuma capa encontrada. Tente outro título, o autor ou o ISBN.'
          : 'Digite ao menos 2 letras para buscar.';

  if (!open)
    return (
      <button
        type="button"
        className="filter-button cover-search__open"
        onClick={start}
      >
        <Icon name="search" size={16} />
        Procurar capa
      </button>
    );
  return (
    <section className="cover-search" aria-label="Procurar capa">
      <div className="cover-search__bar">
        <Field label="Buscar capa por título, autor ou ISBN">
          <input
            ref={input}
            maxLength={200}
            autoComplete="off"
            enterKeyHint="search"
            aria-describedby={`${id}-status`}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
          />
        </Field>
        <button
          type="button"
          className="filter-button"
          onClick={() => find(query)}
        >
          Buscar
        </button>
      </div>
      <p className="record-hint" id={`${id}-status`} aria-live="polite">
        {message}
      </p>
      {results.length > 0 && (
        <ul className="cover-search__grid" aria-label="Capas encontradas">
          {results.map((result) => {
            const details = [result.author, result.year]
              .filter(Boolean)
              .join(', ');
            return (
              <li key={result.key}>
                <button
                  type="button"
                  aria-pressed={current === result.coverUrl}
                  aria-label={`Usar capa de ${result.title}${details ? `, ${details}` : ''}`}
                  title={result.title}
                  onClick={() => onChoose(result.coverUrl ?? '')}
                >
                  <BookCover url={result.coverUrl} size="list" />
                  <small>{result.year ?? result.title}</small>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="record-hint">
        Só o texto da busca é enviado ao Google Books e ao Open Library.
      </p>
      <button type="button" className="text-action" onClick={close}>
        Fechar busca de capa
      </button>
    </section>
  );
}
