import type {
  Book,
  BookFormat,
  BookUnit,
  ReadingEntry,
  StudySession,
} from './types';
import { daysBetween, inLastDays, shiftDate } from '../records/dates';

/** Unidade padrão do formato: minutos no audiolivro, páginas nos demais. */
export function defaultBookUnit(format: BookFormat | undefined): BookUnit {
  return format === 'audio' ? 'minutes' : 'pages';
}
/** Unidades que o leitor pode escolher em cada formato. */
export function bookUnitsFor(format: BookFormat | undefined): BookUnit[] {
  return format === 'audio' ? ['minutes', 'chapters'] : ['pages', 'chapters'];
}
/** Unidade de progresso efetiva do livro. */
export function bookUnitKind(book: Pick<Book, 'format' | 'unit'>): BookUnit {
  return book.unit ?? defaultBookUnit(book.format);
}
const unitNames: Record<BookUnit, [string, string]> = {
  pages: ['página', 'páginas'],
  chapters: ['capítulo', 'capítulos'],
  minutes: ['minuto', 'minutos'],
};
/** Rótulos da unidade do livro: singular e plural. */
export function bookUnit(
  book: Pick<Book, 'format' | 'unit'>,
): [string, string] {
  return unitNames[bookUnitKind(book)];
}
export function bookProgress(book: Book, readings: readonly ReadingEntry[]) {
  const pages = readings
    .filter((item) => item.bookId === book.id)
    .reduce((sum, item) => sum + item.pages, 0);
  return {
    pages,
    remaining: book.totalPages - pages,
    percent: Math.round((pages / book.totalPages) * 100),
    completed: pages === book.totalPages,
  };
}
/** Janela do ritmo de leitura, em dias (inclui hoje). */
export const PACE_WINDOW_DAYS = 14;
/**
 * Ritmo recente de um livro em andamento: média por dia nos últimos 14 dias
 * (páginas ou minutos) e data estimada de término nesse ritmo. Sem leituras
 * na janela, não há previsão.
 */
export function bookPace(
  book: Book,
  readings: readonly ReadingEntry[],
  today: string,
): { perDay: number; finishOn: string | null } {
  const { remaining } = bookProgress(book, readings);
  const recent = readings
    .filter(
      (entry) =>
        entry.bookId === book.id &&
        entry.date <= today &&
        daysBetween(today, entry.date) < PACE_WINDOW_DAYS,
    )
    .reduce((sum, entry) => sum + entry.pages, 0);
  const perDay = recent / PACE_WINDOW_DAYS;
  if (remaining <= 0 || perDay <= 0) return { perDay, finishOn: null };
  return { perDay, finishOn: shiftDate(today, Math.ceil(remaining / perDay)) };
}
function sumWhere(
  readings: readonly ReadingEntry[],
  include: (entry: ReadingEntry) => boolean,
) {
  return readings.filter(include).reduce((sum, entry) => sum + entry.pages, 0);
}
/**
 * Indicadores do pilar, separados pela unidade de cada livro: páginas e
 * capítulos não se misturam; `weeklyMinutes`/`monthlyMinutes` somam minutos
 * ouvidos de audiolivros e sessões de estudo.
 */
export function readingStats(
  books: readonly Book[],
  readings: readonly ReadingEntry[],
  today: string,
  sessions: readonly StudySession[] = [],
) {
  const units = new Map(books.map((book) => [book.id, bookUnitKind(book)]));
  // Leituras de livro ausente contam como páginas (padrão anterior).
  const unitOf = (entry: ReadingEntry) => units.get(entry.bookId) ?? 'pages';
  const weekly = (date: string) => inLastDays(date, today, 7);
  const monthly = (date: string) =>
    date.startsWith(today.slice(0, 7)) && date <= today;
  const sum = (unit: BookUnit, window: (date: string) => boolean) =>
    sumWhere(readings, (e) => unitOf(e) === unit && window(e.date));
  const minutes = (window: (date: string) => boolean) =>
    sum('minutes', window) +
    sessions
      .filter((session) => window(session.date))
      .reduce((total, session) => total + session.minutes, 0);
  return {
    total: sum('pages', () => true),
    weekly: sum('pages', weekly),
    monthly: sum('pages', monthly),
    completed: books.filter((book) => bookProgress(book, readings).completed)
      .length,
    weeklyChapters: sum('chapters', weekly),
    monthlyChapters: sum('chapters', monthly),
    weeklyMinutes: minutes(weekly),
    monthlyMinutes: minutes(monthly),
  };
}
/** Minutos formatados como “45 min” ou “1 h 30 min”. */
export function formatMinutes(total: number) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (!hours) return `${minutes} min`;
  return minutes ? `${hours} h ${minutes} min` : `${hours} h`;
}

/** Incrementos dos botões rápidos de “Lendo agora”, por unidade. */
const QUICK_STEPS: Record<BookUnit, readonly number[]> = {
  pages: [5, 10, 20],
  chapters: [1, 3],
  minutes: [15, 30],
};
/**
 * Botões rápidos de um livro em andamento: os incrementos que cabem no que
 * falta e, se o menor não couber, um botão com exatamente o restante.
 */
export function quickSteps(book: Book, remaining: number): number[] {
  if (remaining <= 0) return [];
  const steps = QUICK_STEPS[bookUnitKind(book)].filter(
    (step) => step <= remaining,
  );
  return steps.length ? steps : [remaining];
}
/**
 * Data em que o livro foi concluído: a da leitura que completou o total, em
 * ordem cronológica. `null` se não estiver concluído.
 */
export function bookFinishedOn(
  book: Book,
  readings: readonly ReadingEntry[],
): string | null {
  const entries = readings
    .filter((entry) => entry.bookId === book.id)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  let sum = 0;
  for (const entry of entries) {
    sum += entry.pages;
    if (sum >= book.totalPages)
      return sum === book.totalPages ? entry.date : null;
  }
  return null;
}
export interface BooksYear {
  year: number;
  total: number;
  /** Livros de anos anteriores importados ao histórico. */
  imported: number;
  /** Livros da biblioteca concluídos no app nesse ano. */
  library: number;
}
/**
 * Livros lidos por ano: importados (pelo ano informado) somados aos da
 * biblioteca concluídos (pelo ano da conclusão). Anos sem livros entre o
 * primeiro e o último aparecem com zero, para o eixo não pular anos.
 */
export function booksPerYear(
  books: readonly Book[],
  readings: readonly ReadingEntry[],
  pastReads: readonly { year: number }[],
): BooksYear[] {
  const years = new Map<number, BooksYear>();
  const entry = (year: number) => {
    const found = years.get(year) ?? {
      year,
      total: 0,
      imported: 0,
      library: 0,
    };
    years.set(year, found);
    return found;
  };
  for (const item of pastReads) {
    const row = entry(item.year);
    row.imported += 1;
    row.total += 1;
  }
  for (const book of books) {
    const finished = bookFinishedOn(book, readings);
    if (!finished) continue;
    const row = entry(Number(finished.slice(0, 4)));
    row.library += 1;
    row.total += 1;
  }
  if (!years.size) return [];
  const list = [...years.keys()];
  const first = Math.min(...list);
  const last = Math.max(...list);
  return Array.from({ length: last - first + 1 }, (_, index) =>
    entry(first + index),
  );
}

/**
 * Audiolivro registrado pela posição em que o ouvinte parou: o tempo ouvido
 * é a posição menos o que já estava registrado (sem contar a própria leitura,
 * na correção). `listened` ≤ 0 significa posição antes do ponto atual.
 */
export function listenedFromPosition(
  book: Book,
  readings: readonly ReadingEntry[],
  position: number,
  editingId?: string,
) {
  const before = bookProgress(
    book,
    readings.filter((entry) => entry.id !== editingId),
  ).pages;
  return { before, listened: position - before };
}

/**
 * Posição acumulada ao fim de cada leitura (por livro, em ordem de data): no
 * audiolivro, é o ponto em que o ouvinte parou naquela sessão. No mesmo dia,
 * vale a ordem de registro (a ordenação é estável), não o ID aleatório.
 */
export function readingEndPositions(readings: readonly ReadingEntry[]) {
  const ends = new Map<string, number>();
  const totals = new Map<string, number>();
  for (const entry of [...readings].sort((a, b) =>
    a.date.localeCompare(b.date),
  )) {
    const total = (totals.get(entry.bookId) ?? 0) + entry.pages;
    totals.set(entry.bookId, total);
    ends.set(entry.id, total);
  }
  return ends;
}
/** Quantidade de uma leitura no texto da unidade: “2 h 20 min”, “3 capítulos”. */
export function readingAmount(
  book: Pick<Book, 'format' | 'unit'> | undefined,
  amount: number,
) {
  if (book && bookUnitKind(book) === 'minutes') return formatMinutes(amount);
  const [one, many] = book ? bookUnit(book) : ['página', 'páginas'];
  return `${amount} ${amount === 1 ? one : many}`;
}
