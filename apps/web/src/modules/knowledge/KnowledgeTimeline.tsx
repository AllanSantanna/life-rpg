import { useId, useRef, useState } from 'react';
import { ActionMenu } from '../../shared/components/ActionMenu';
import { ConfirmAction } from '../../shared/components/ConfirmAction';
import { Icon } from '../../shared/components/Icon';
import { plural } from '../../shared/lib/plural';
import { Empty } from '../records/RecordUI';
import { shiftDate } from '../records/dates';
import type { RecordCommand } from '../records/types';
import { BookCover } from './BookCover';
import {
  bookUnitKind,
  formatMinutes,
  readingAmount,
  readingEndPositions,
} from './calculations';
import {
  studyKindLabels,
  type Book,
  type ReadingEntry,
  type StudySession,
} from './types';

export type TimelineFilter = 'all' | 'books' | 'audio' | 'sessions';
const filters: { id: TimelineFilter; label: string }[] = [
  { id: 'all', label: 'Tudo' },
  { id: 'books', label: 'Livros' },
  { id: 'audio', label: 'Audiolivros' },
  { id: 'sessions', label: 'Sessões' },
];
/** Dias exibidos por vez; “Mostrar mais dias” acrescenta o mesmo tanto. */
export const TIMELINE_PAGE_DAYS = 7;

type Entry =
  | {
      kind: 'reading';
      id: string;
      date: string;
      reading: ReadingEntry;
      book: Book | undefined;
      audio: boolean;
      /** Esta leitura completou o livro. */
      finished: boolean;
      end: number | undefined;
    }
  | { kind: 'session'; id: string; date: string; session: StudySession };

type ReadingItem = Extract<Entry, { kind: 'reading' }>;
/** Registros do mesmo livro num dia, do mais recente ao mais antigo. */
interface BookDay {
  kind: 'book';
  bookId: string;
  book: Book | undefined;
  audio: boolean;
  entries: ReadingItem[];
}
/**
 * Itens de um dia na ordem do mais recente: cada livro aparece uma vez (na
 * posição do seu registro mais recente) e as sessões continuam individuais.
 */
function dayItems(entries: readonly Entry[]) {
  const items: (BookDay | Extract<Entry, { kind: 'session' }>)[] = [];
  const byBook = new Map<string, BookDay>();
  for (const entry of entries) {
    if (entry.kind === 'session') {
      items.push(entry);
      continue;
    }
    const known = byBook.get(entry.reading.bookId);
    if (known) {
      known.entries.push(entry);
      continue;
    }
    const item: BookDay = {
      kind: 'book',
      bookId: entry.reading.bookId,
      book: entry.book,
      audio: entry.audio,
      entries: [entry],
    };
    byBook.set(entry.reading.bookId, item);
    items.push(item);
  }
  return items;
}
function Finished() {
  return (
    <p className="knowledge-timeline__finished">
      <Icon name="trophy" size={14} />
      Concluiu o livro
    </p>
  );
}

/** “Hoje”, “Ontem”, “13 de novembro” ou “13 de novembro de 2025”. */
function dayLabel(date: string, today: string) {
  if (date === today) return 'Hoje';
  if (date === shiftDate(today, -1)) return 'Ontem';
  return new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'long',
    ...(date.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}
/** Total do dia sem misturar unidades: “30 páginas · 3 capítulos · 1 h”. */
function dayTotal(entries: readonly Entry[]) {
  let pages = 0,
    chapters = 0,
    minutes = 0;
  for (const entry of entries) {
    if (entry.kind === 'session') minutes += entry.session.minutes;
    else {
      const unit = entry.book ? bookUnitKind(entry.book) : 'pages';
      if (unit === 'minutes') minutes += entry.reading.pages;
      else if (unit === 'chapters') chapters += entry.reading.pages;
      else pages += entry.reading.pages;
    }
  }
  return [
    pages && plural(pages, 'página', 'páginas'),
    chapters && plural(chapters, 'capítulo', 'capítulos'),
    minutes && formatMinutes(minutes),
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Histórico único de Conhecimento: leituras (livros e audiolivros) e sessões
 * de estudo numa linha do tempo agrupada por dia, com total do dia, capa,
 * marco de conclusão, filtros e “Mostrar mais dias” (7 por vez). Registros
 * do mesmo livro no mesmo dia viram uma linha com o total do dia e “Ver N
 * registros” para os individuais. Cada registro tem um menu “Ações”
 * (Editar, Excluir); excluir abre a confirmação oficial na linha. Fica na
 * aba “Linha do tempo” de `KnowledgeHistory`.
 */
export function KnowledgeTimeline({
  books,
  readings,
  sessions,
  today,
  highlight,
  run,
  onEditReading,
  onEditSession,
}: {
  books: readonly Book[];
  readings: readonly ReadingEntry[];
  sessions: readonly StudySession[];
  today: string;
  highlight: string | null;
  run: (command: RecordCommand) => string | null;
  onEditReading: (id: string) => void;
  onEditSession: (id: string) => void;
}) {
  const [filter, setFilter] = useState<TimelineFilter>('all');
  const [days, setDays] = useState(TIMELINE_PAGE_DAYS);
  const [confirming, setConfirming] = useState<string | null>(null);
  /** Grupos “livro no dia” abertos (`data:livro`). */
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const baseId = useId();
  const rows = useRef(new Map<string, HTMLLIElement>());
  const ends = readingEndPositions(readings);
  const bookOf = (id: string) => books.find((book) => book.id === id);
  // Registro mais recente primeiro; no mesmo dia, o último registrado no topo.
  const all: Entry[] = [
    ...readings.map((reading, index) => {
      const book = bookOf(reading.bookId);
      const end = ends.get(reading.id);
      return {
        order: index,
        entry: {
          kind: 'reading' as const,
          id: reading.id,
          date: reading.date,
          reading,
          book,
          audio: !!book && bookUnitKind(book) === 'minutes',
          finished: !!book && end === book.totalPages,
          end,
        },
      };
    }),
    ...sessions.map((session, index) => ({
      order: readings.length + index,
      entry: {
        kind: 'session' as const,
        id: session.id,
        date: session.date,
        session,
      },
    })),
  ]
    .sort(
      (a, b) => b.entry.date.localeCompare(a.entry.date) || b.order - a.order,
    )
    .map((item) => item.entry);
  const visible = all.filter((entry) =>
    filter === 'all'
      ? true
      : filter === 'sessions'
        ? entry.kind === 'session'
        : entry.kind === 'reading' && entry.audio === (filter === 'audio'),
  );
  const groups: { date: string; entries: Entry[] }[] = [];
  for (const entry of visible) {
    const last = groups.at(-1);
    if (last?.date === entry.date) last.entries.push(entry);
    else groups.push({ date: entry.date, entries: [entry] });
  }
  const shown = groups.slice(0, days);

  function closeConfirm(id: string) {
    setConfirming(null);
    // Devolve o foco ao menu da linha (se ela ainda existir).
    requestAnimationFrame(() =>
      rows.current
        .get(id)
        ?.querySelector<HTMLElement>('.knowledge-timeline__menu button')
        ?.focus(),
    );
  }
  function describe(entry: Entry) {
    if (entry.kind === 'session')
      return `${studyKindLabels[entry.session.kind]}: ${entry.session.subject}, ${formatMinutes(entry.session.minutes)}`;
    const amount = readingAmount(entry.book, entry.reading.pages);
    return `${entry.book?.title ?? 'Livro indisponível'}, ${amount}${entry.audio ? ' ouvidos' : ''}`;
  }

  /** Ações de um registro: menu (Editar, Excluir) ou a confirmação na linha. */
  function actions(entry: Entry, label: string) {
    if (confirming === entry.id)
      return (
        <div className="knowledge-timeline__confirm">
          <ConfirmAction
            startOpen
            label="Excluir"
            ariaLabel={`Excluir ${label}`}
            detail={
              entry.kind === 'session'
                ? `A sessão de ${formatMinutes(entry.session.minutes)} será excluída; o XP e o Radar são recalculados.`
                : `O registro de ${readingAmount(entry.book, entry.reading.pages)} será excluído; o progresso do livro e o XP são recalculados.`
            }
            onConfirm={() =>
              run(
                entry.kind === 'session'
                  ? { type: 'deleteStudySession', id: entry.id }
                  : { type: 'deleteReading', id: entry.id },
              )
            }
            onClose={() => closeConfirm(entry.id)}
          />
        </div>
      );
    return (
      <div className="knowledge-timeline__menu">
        <ActionMenu
          label="Ações"
          accessibleLabel={`Ações de ${label}`}
          items={[
            {
              id: 'edit',
              label: 'Editar',
              accessibleLabel: `Editar ${label}`,
              icon: 'edit',
              onSelect: () =>
                entry.kind === 'session'
                  ? onEditSession(entry.id)
                  : onEditReading(entry.id),
            },
            {
              id: 'delete',
              label: 'Excluir',
              accessibleLabel: `Excluir ${label}`,
              icon: 'trash',
              onSelect: () => setConfirming(entry.id),
            },
          ]}
        />
      </div>
    );
  }
  const rowRef = (id: string) => (element: HTMLLIElement | null) => {
    if (element) rows.current.set(id, element);
    else rows.current.delete(id);
  };
  /** Texto da quantidade de uma leitura (audiolivro com tempo e posição). */
  function amountText(
    book: Book | undefined,
    amount: number,
    audio: boolean,
    end: number | undefined,
  ) {
    const text = readingAmount(book, amount);
    if (!audio) return text;
    return `Audiolivro · ${text} ouvidos${end !== undefined ? ` · parou em ${formatMinutes(end)}` : ''}`;
  }
  /** Linha de um único registro (sessão ou leitura). */
  function entryRow(entry: Entry) {
    const label = describe(entry);
    return (
      <li
        key={entry.id}
        ref={rowRef(entry.id)}
        className="knowledge-timeline__item"
        data-finished={
          (entry.kind === 'reading' && entry.finished) || undefined
        }
        data-highlighted={highlight === entry.id || undefined}
      >
        {entry.kind === 'reading' ? (
          <BookCover url={entry.book?.coverUrl} size="thumb" />
        ) : (
          <span className="knowledge-timeline__icon" aria-hidden="true">
            <Icon name="clock" size={16} />
          </span>
        )}
        <div className="knowledge-timeline__text">
          {entry.kind === 'reading' ? (
            <>
              <strong>{entry.book?.title ?? 'Livro indisponível'}</strong>
              <p>
                {amountText(
                  entry.book,
                  entry.reading.pages,
                  entry.audio,
                  entry.end,
                )}
              </p>
              {entry.finished && <Finished />}
            </>
          ) : (
            <>
              <strong>{entry.session.subject}</strong>
              <p>
                {studyKindLabels[entry.session.kind]} ·{' '}
                {formatMinutes(entry.session.minutes)}
              </p>
              {entry.session.notes && (
                <details className="book-row__notes">
                  <summary>Anotações e aprendizados</summary>
                  <p>{entry.session.notes}</p>
                </details>
              )}
            </>
          )}
        </div>
        {actions(entry, label)}
      </li>
    );
  }
  /**
   * Vários registros do mesmo livro no dia (ex.: toques de +5 páginas ou
   * trechos de audiolivro) viram uma linha com o total do dia; os registros
   * individuais ficam em “Ver N registros”, para corrigir ou excluir.
   */
  function bookRow(item: BookDay, date: string) {
    const key = `${date}:${item.bookId}`;
    const open = expanded.has(key);
    const title = item.book?.title ?? 'Livro indisponível';
    const listId = `${baseId}-${key}`;
    const total = item.entries.reduce(
      (sum, entry) => sum + entry.reading.pages,
      0,
    );
    return (
      <li
        key={key}
        className="knowledge-timeline__item knowledge-timeline__group"
        data-finished={
          item.entries.some((entry) => entry.finished) || undefined
        }
        data-highlighted={
          item.entries.some((entry) => entry.id === highlight) || undefined
        }
      >
        <BookCover url={item.book?.coverUrl} size="thumb" />
        <div className="knowledge-timeline__text">
          <strong>{title}</strong>
          <p>
            {amountText(item.book, total, item.audio, item.entries[0]!.end)} ·{' '}
            {item.entries.length} registros
          </p>
          {item.entries.some((entry) => entry.finished) && <Finished />}
        </div>
        <button
          type="button"
          className="text-action knowledge-timeline__toggle"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={`${open ? 'Ocultar registros' : `Ver ${item.entries.length} registros`} de ${title}`}
          onClick={() =>
            setExpanded((current) => {
              const next = new Set(current);
              if (open) next.delete(key);
              else next.add(key);
              return next;
            })
          }
        >
          {open ? 'Ocultar registros' : `Ver ${item.entries.length} registros`}
          <Icon
            name="chevron"
            size={16}
            className="knowledge-timeline__chevron"
          />
        </button>
        {open && (
          <ul id={listId} className="knowledge-timeline__entries">
            {item.entries.map((entry) => (
              <li
                key={entry.id}
                ref={rowRef(entry.id)}
                data-highlighted={highlight === entry.id || undefined}
              >
                <span>
                  {amountText(
                    entry.book,
                    entry.reading.pages,
                    entry.audio,
                    entry.end,
                  )}
                  {entry.finished && ' · concluiu o livro'}
                </span>
                {actions(entry, describe(entry))}
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  }

  return (
    <section aria-label="Histórico de leitura e estudo">
      <div
        className="knowledge-timeline__filters"
        role="group"
        aria-label="Filtrar histórico"
      >
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            className="filter-button"
            aria-pressed={filter === item.id}
            onClick={() => {
              setFilter(item.id);
              setDays(TIMELINE_PAGE_DAYS);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      {shown.map((group) => (
        <section
          key={group.date}
          className="knowledge-timeline__day"
          aria-label={dayLabel(group.date, today)}
        >
          <h3>
            <span>{dayLabel(group.date, today)}</span>
            <small>{dayTotal(group.entries)}</small>
          </h3>
          <ul className="knowledge-timeline__list">
            {dayItems(group.entries).map((item) =>
              item.kind === 'session' || item.entries.length === 1
                ? entryRow(item.kind === 'session' ? item : item.entries[0]!)
                : bookRow(item, group.date),
            )}
          </ul>
        </section>
      ))}
      {groups.length > shown.length && (
        <button
          type="button"
          className="filter-button knowledge-timeline__more"
          onClick={() => setDays((value) => value + TIMELINE_PAGE_DAYS)}
        >
          Mostrar mais dias ({groups.length - shown.length} restantes)
        </button>
      )}
      {!visible.length && (
        <Empty>
          {all.length
            ? 'Nada registrado neste filtro.'
            : 'Suas leituras e sessões de estudo aparecerão aqui, agrupadas por dia.'}
        </Empty>
      )}
    </section>
  );
}
