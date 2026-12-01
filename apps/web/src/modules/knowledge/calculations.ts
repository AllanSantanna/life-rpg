import type { Book, ReadingEntry, StudySession } from './types';
import { daysBetween, inLastDays, shiftDate } from '../records/dates';

/** Audiolivros medem progresso em minutos; os demais formatos, em páginas. */
export function bookUnitKind(book: Pick<Book, 'format'>): 'pages' | 'minutes' {
  return book.format === 'audio' ? 'minutes' : 'pages';
}
/** Rótulos da unidade do livro: singular e plural. */
export function bookUnit(book: Pick<Book, 'format'>): [string, string] {
  return bookUnitKind(book) === 'minutes'
    ? ['minuto', 'minutos']
    : ['página', 'páginas'];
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
 * Indicadores do pilar. Páginas excluem audiolivros (medidos em minutos);
 * `weeklyMinutes`/`monthlyMinutes` somam minutos ouvidos de audiolivros e
 * sessões de estudo.
 */
export function readingStats(
  books: readonly Book[],
  readings: readonly ReadingEntry[],
  today: string,
  sessions: readonly StudySession[] = [],
) {
  const audio = new Set(
    books
      .filter((book) => bookUnitKind(book) === 'minutes')
      .map((book) => book.id),
  );
  const paged = (entry: ReadingEntry) => !audio.has(entry.bookId);
  const weekly = (date: string) => inLastDays(date, today, 7);
  const monthly = (date: string) =>
    date.startsWith(today.slice(0, 7)) && date <= today;
  const minutes = (window: (date: string) => boolean) =>
    sumWhere(readings, (e) => audio.has(e.bookId) && window(e.date)) +
    sessions
      .filter((session) => window(session.date))
      .reduce((sum, session) => sum + session.minutes, 0);
  return {
    total: sumWhere(readings, paged),
    weekly: sumWhere(readings, (e) => paged(e) && weekly(e.date)),
    monthly: sumWhere(readings, (e) => paged(e) && monthly(e.date)),
    completed: books.filter((book) => bookProgress(book, readings).completed)
      .length,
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
