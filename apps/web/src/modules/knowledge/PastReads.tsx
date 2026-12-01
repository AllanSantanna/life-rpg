import { useEffect, useState } from 'react';
import { ConfirmAction } from '../../shared/components/ConfirmAction';
import { CustomDatePicker } from '../../shared/components/CustomDatePicker';
import { plural } from '../../shared/lib/plural';
import { formNumber, formText, newId } from '../records/form';
import { Actions, Empty, Field, RecordForm } from '../records/RecordUI';
import type { RecordCommand } from '../records/types';
import { BookCover } from './BookCover';
import type { BookSearchResult } from './bookSearch';
import {
  findCovers,
  PAST_READS_IMPORT_MAX,
  parsePastReads,
  type PastReadDraft,
} from './pastReads';
import { PAST_READ_YEAR_MIN, type PastRead } from './types';

/** Capas mostradas por vez na estante do ano. */
export const PAST_SHELF_PAGE = 12;

type Review = { draft: PastReadDraft; coverUrl?: string; author?: string }[];
type Step =
  | { kind: 'edit' }
  | { kind: 'searching'; done: number; total: number }
  | { kind: 'review'; items: Review; duplicates: number };

/**
 * Livros lidos em anos anteriores: registro histórico com capa, sem XP,
 * Radar, classe ou conquistas. A importação tem duas etapas: colar a lista
 * (um livro por linha, anos como separadores) e revisar as capas encontradas
 * antes de salvar. Nada é gravado sem “Salvar”. Mostra um ano por vez,
 * escolhido nos botões de ano, na aba “Anos anteriores” de `KnowledgeHistory`.
 */
export function PastReads({
  pastReads,
  today,
  run,
  search,
  highlight = null,
}: {
  pastReads: readonly PastRead[];
  /** `ano:<AAAA>` destaca o grupo do ano recém-importado. */
  highlight?: string | null;
  today: string;
  run: (command: RecordCommand) => string | null;
  /** Injeção para testes. */
  search?: (query: string) => Promise<BookSearchResult[]>;
}) {
  const maxYear = Number(today.slice(0, 4));
  const [importing, setImporting] = useState(false);
  const [step, setStep] = useState<Step>({ kind: 'edit' });
  const [text, setText] = useState('');
  const [year, setYear] = useState(String(maxYear - 1));
  // Ordem cronológica nos botões (como no gráfico de livros por ano).
  const years = [...new Set(pastReads.map((item) => item.year))].sort(
    (a, b) => a - b,
  );
  // Um ano por vez (o mais recente, ou o recém-importado em destaque), com
  // as capas do ano aos poucos.
  const [shownYear, setShownYear] = useState<number | null>(null);
  const [shelfSize, setShelfSize] = useState(PAST_SHELF_PAGE);
  const highlightedYear = highlight?.startsWith('ano:')
    ? Number(highlight.slice(4))
    : null;
  useEffect(() => {
    if (!highlightedYear) return;
    setShownYear(highlightedYear);
    setShelfSize(PAST_SHELF_PAGE);
  }, [highlightedYear]);
  const activeYear =
    shownYear !== null && years.includes(shownYear) ? shownYear : years.at(-1);

  function close() {
    setImporting(false);
    setStep({ kind: 'edit' });
    setText('');
  }
  /** Valida a lista na hora; a busca de capas segue em segundo plano. */
  function prepare(data: FormData): string | null {
    const defaultYear = formNumber(data, 'year');
    if (
      !Number.isInteger(defaultYear) ||
      defaultYear < PAST_READ_YEAR_MIN ||
      defaultYear > maxYear
    )
      return `Informe um ano entre ${PAST_READ_YEAR_MIN} e ${maxYear}.`;
    const parsed = parsePastReads(
      formText(data, 'list'),
      defaultYear,
      maxYear,
      pastReads,
    );
    if (parsed.invalidYears.length)
      return `Ano fora do intervalo de ${PAST_READ_YEAR_MIN} a ${maxYear}: ${parsed.invalidYears.join(', ')}.`;
    if (!parsed.drafts.length)
      return parsed.duplicates
        ? 'Todos os livros da lista já estão no histórico.'
        : 'Cole ao menos um livro, um por linha.';
    if (parsed.drafts.length > PAST_READS_IMPORT_MAX)
      return `Importe até ${PAST_READS_IMPORT_MAX} livros por vez.`;
    void lookup(parsed.drafts, parsed.duplicates);
    return null;
  }
  async function lookup(drafts: PastReadDraft[], duplicates: number) {
    setStep({ kind: 'searching', done: 0, total: drafts.length });
    const items = await findCovers(drafts, {
      ...(search ? { search } : {}),
      onProgress: (done) =>
        setStep({ kind: 'searching', done, total: drafts.length }),
    });
    setStep({ kind: 'review', items, duplicates });
  }

  return (
    <section aria-label="Livros lidos em anos anteriores">
      <p className="record-hint">
        Registro histórico das suas leituras passadas, agrupado por ano. Não
        gera XP nem conta para Radar, classe ou conquistas.
      </p>
      {!importing && (
        <div className="record-actions">
          <button
            type="button"
            className="filter-button"
            onClick={() => setImporting(true)}
          >
            Importar livros lidos
          </button>
        </div>
      )}
      {importing && step.kind === 'edit' && (
        <RecordForm title="Importar livros lidos" onSubmit={prepare}>
          <Field label="Ano das leituras">
            <CustomDatePicker
              label="Ano das leituras"
              mode="year"
              name="year"
              required
              min={String(PAST_READ_YEAR_MIN)}
              max={String(maxYear)}
              value={year}
              onChange={setYear}
            />
          </Field>
          <Field label="Livros lidos (um por linha)">
            <textarea
              className="knowledge-notes past-reads__list"
              name="list"
              required
              value={text}
              placeholder={
                'Dom Casmurro - Machado de Assis\nO Alquimista\n2023\nSapiens - Yuval Noah Harari'
              }
              onChange={(event) => setText(event.target.value)}
            />
          </Field>
          <p className="record-hint">
            Use “Título - Autor” se quiser. Uma linha só com um ano (ex.: 2023)
            começa o grupo daquele ano, para colar vários anos de uma vez. As
            capas são buscadas no Google Books e no Open Library; só os títulos
            são enviados.
          </p>
          <Actions
            submit="Buscar capas e revisar"
            onCancel={close}
            cancel="Cancelar"
          />
        </RecordForm>
      )}
      {importing && step.kind === 'searching' && (
        <p className="record-hint" role="status">
          Buscando capas… {step.done} de {step.total}
        </p>
      )}
      {importing && step.kind === 'review' && (
        <RecordForm
          title="Revisar importação"
          onSubmit={() => {
            const values: PastRead[] = step.items.map(
              ({ draft, coverUrl, author }) => ({
                id: newId(),
                year: draft.year,
                title: draft.title,
                ...(author ? { author } : {}),
                ...(coverUrl ? { coverUrl } : {}),
              }),
            );
            const error = run({ type: 'importPastReads', values });
            if (!error) close();
            return error;
          }}
        >
          <p className="record-hint" role="status">
            {plural(step.items.length, 'livro pronto', 'livros prontos')} para
            salvar;{' '}
            {plural(
              step.items.filter((item) => item.coverUrl).length,
              'capa encontrada',
              'capas encontradas',
            )}
            .
            {step.duplicates > 0 &&
              ` ${plural(step.duplicates, 'repetido ignorado', 'repetidos ignorados')}.`}
          </p>
          <ul className="past-reads__review">
            {step.items.map((item, index) => (
              <li key={`${item.draft.year}:${item.draft.title}:${index}`}>
                <BookCover url={item.coverUrl} size="result" />
                <div>
                  <strong>{item.draft.title}</strong>
                  <p>
                    {[item.author, item.draft.year].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <button
                  type="button"
                  className="filter-button"
                  aria-label={`Remover ${item.draft.title} da importação`}
                  onClick={() => {
                    const items = step.items.filter((_, i) => i !== index);
                    setStep(
                      items.length ? { ...step, items } : { kind: 'edit' },
                    );
                  }}
                >
                  Remover
                </button>
              </li>
            ))}
          </ul>
          <Actions
            submit={`Salvar ${plural(step.items.length, 'livro', 'livros')}`}
            onCancel={() => setStep({ kind: 'edit' })}
            cancel="Voltar e editar"
          />
        </RecordForm>
      )}
      {years.length > 1 && (
        <div
          className="knowledge-timeline__filters past-reads__years"
          role="group"
          aria-label="Escolher ano"
        >
          {years.map((item) => (
            <button
              key={item}
              type="button"
              className="filter-button"
              aria-pressed={item === activeYear}
              onClick={() => {
                setShownYear(item);
                setShelfSize(PAST_SHELF_PAGE);
              }}
            >
              {item}
            </button>
          ))}
        </div>
      )}
      {years
        .filter((item) => item === activeYear)
        .map((item) => {
          const books = pastReads.filter((book) => book.year === item);
          return (
            <section
              key={item}
              className="past-reads__year"
              aria-label={`Lidos em ${item}`}
              data-highlighted={highlight === `ano:${item}` || undefined}
            >
              <h3>
                {item} · {plural(books.length, 'livro', 'livros')}
              </h3>
              <ul className="past-reads__shelf">
                {books.slice(0, shelfSize).map((book) => (
                  <li key={book.id}>
                    <BookCover url={book.coverUrl} size="shelf" />
                    <strong>{book.title}</strong>
                    {book.author && <p>{book.author}</p>}
                    <ConfirmAction
                      label="Remover"
                      ariaLabel={`Remover ${book.title}, lido em ${item}`}
                      detail={`${book.title} será removido do histórico de ${item}.`}
                      confirmLabel="Confirmar remoção"
                      onConfirm={() =>
                        run({ type: 'deletePastRead', id: book.id })
                      }
                    />
                  </li>
                ))}
              </ul>
              {books.length > shelfSize && (
                <button
                  type="button"
                  className="filter-button knowledge-timeline__more"
                  onClick={() =>
                    setShelfSize((value) => value + PAST_SHELF_PAGE)
                  }
                >
                  Mostrar mais livros de {item} ({books.length - shelfSize}{' '}
                  restantes)
                </button>
              )}
            </section>
          );
        })}
      {!pastReads.length && !importing && (
        <Empty>
          Importe as leituras de anos anteriores para guardar sua estante.
        </Empty>
      )}
    </section>
  );
}
