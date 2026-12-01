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
