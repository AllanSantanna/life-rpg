import { searchBooks, type BookSearchResult } from './bookSearch';
import { PAST_READ_YEAR_MIN, type PastRead } from './types';

/** Linha lida da lista colada, antes da busca de capa. */
export interface PastReadDraft {
  year: number;
  title: string;
  author?: string;
}
/** Limite por importação: evita centenas de consultas às APIs de uma vez. */
export const PAST_READS_IMPORT_MAX = 200;

/** Marcadores comuns de listas: “1.”, “2)”, “-”, “*”, “•”. */
const BULLET = /^(?:\d{1,3}\s*[.)]\s+|[-*•·]\s+)/;
/** Separador “Título - Autor” (hífen, meia-risca ou travessão com espaços). */
const AUTHOR_SEPARATOR = /\s+[-–—]\s+/;

/**
 * Lê a lista colada: um livro por linha, opcionalmente “Título - Autor”.
 * Uma linha contendo só um ano (ex.: 2023) inicia o grupo desse ano; antes
 * dela vale `defaultYear`. Linhas vazias são ignoradas. Repetições dentro da
 * lista ou já salvas (mesmo ano e título, sem diferenciar maiúsculas) ficam
 * em `duplicates`.
 */
export function parsePastReads(
  text: string,
  defaultYear: number,
  maxYear: number,
  existing: readonly PastRead[] = [],
): {
  drafts: PastReadDraft[];
  duplicates: number;
  invalidYears: string[];
} {
  const seen = new Set(
    existing.map(
      (item) => `${item.year}:${item.title.toLocaleLowerCase('pt-BR')}`,
    ),
  );
  const drafts: PastReadDraft[] = [];
  const invalidYears: string[] = [];
  let duplicates = 0;
  let year = defaultYear;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim().replace(BULLET, '').trim();
    if (!line) continue;
    const header = /^(\d{4})\s*:?$/.exec(line);
    if (header) {
      const value = Number(header[1]);
      if (value < PAST_READ_YEAR_MIN || value > maxYear)
        invalidYears.push(line);
      else year = value;
      continue;
    }
    const [title = '', ...rest] = line.split(AUTHOR_SEPARATOR);
    const author = rest.join(' - ').trim();
    const draft: PastReadDraft = { year, title: title.trim().slice(0, 200) };
    if (author) draft.author = author.slice(0, 200);
    if (!draft.title) continue;
    const key = `${year}:${draft.title.toLocaleLowerCase('pt-BR')}`;
    if (seen.has(key)) {
      duplicates += 1;
      continue;
    }
    seen.add(key);
    drafts.push(draft);
  }
  return { drafts, duplicates, invalidYears };
}

/**
 * Busca capa e autor de cada livro, duas consultas por vez. Um livro sem
 * resultado (ou com falha na busca) segue sem capa; o título digitado é
 * sempre preservado. `onProgress` informa quantos já foram consultados.
 */
export async function findCovers(
  drafts: readonly PastReadDraft[],
  {
    search = searchBooks,
    onProgress,
  }: {
    search?: (query: string) => Promise<BookSearchResult[]>;
    onProgress?: (done: number) => void;
  } = {},
): Promise<{ draft: PastReadDraft; coverUrl?: string; author?: string }[]> {
  const results: {
    draft: PastReadDraft;
    coverUrl?: string;
    author?: string;
  }[] = drafts.map((draft) => ({ draft }));
  let next = 0;
  let done = 0;
  async function worker() {
    while (next < drafts.length) {
      const index = next++;
      const draft = drafts[index]!;
      try {
        const [found] = await search(
          [draft.title, draft.author].filter(Boolean).join(' '),
        );
        const result = results[index]!;
        if (found?.coverUrl) result.coverUrl = found.coverUrl;
        const author = draft.author ?? found?.author;
        if (author) result.author = author;
      } catch {
        // Sem capa: o livro é salvo só com o título.
      }
      onProgress?.(++done);
    }
  }
  await Promise.all([worker(), worker()]);
  return results;
}
