/**
 * Busca de metadados de livros (título, autor, páginas e capa) em APIs
 * públicas, sem chave e direto do navegador. Google Books tem o melhor acervo
 * de edições em português; Open Library é a reserva quando o Google falha,
 * atinge a cota anônima ou não encontra nada. Só o texto digitado na busca é
 * enviado; nenhum outro dado do jogador sai do aparelho.
 */
export interface BookSearchResult {
  /** Identificador estável dentro da fonte (para listas). */
  key: string;
  title: string;
  author?: string;
  pages?: number;
  year?: string;
  coverUrl?: string;
  source: 'google' | 'openlibrary';
}
type Fetcher = typeof fetch;

export const BOOK_SEARCH_LIMIT = 8;
const TIMEOUT = 10000;
const COVER_URL_MAX = 2048;
export const BOOK_SEARCH_UNAVAILABLE =
  'Não foi possível buscar os dados do livro agora. Verifique a conexão ou preencha manualmente.';

/** Capa aceita no armazenamento: URL HTTPS absoluta e de tamanho limitado. */
export function isCoverUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > COVER_URL_MAX) return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}
function https(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  // O Google Books devolve miniaturas em http e com a dobra de página.
  const secure = url
    .replace(/^http:\/\//, 'https://')
    .replace('&edge=curl', '');
  return isCoverUrl(secure) ? secure : undefined;
}
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const clean = (value: unknown, max = 200) =>
  typeof value === 'string' && value.trim()
    ? value.trim().slice(0, max)
    : undefined;
const pageCount = (value: unknown) =>
  typeof value === 'number' &&
  Number.isSafeInteger(value) &&
  value > 0 &&
  value <= 1e6
    ? value
    : undefined;

/** Monta um resultado omitindo campos ausentes (TypeScript estrito). */
function result(
  base: Pick<BookSearchResult, 'key' | 'title' | 'source'>,
  extra: {
    author?: string | undefined;
    pages?: number | undefined;
    year?: string | undefined;
    coverUrl?: string | undefined;
  },
): BookSearchResult {
  const value: BookSearchResult = { ...base };
  if (extra.author) value.author = extra.author;
  if (extra.pages) value.pages = extra.pages;
  if (extra.year) value.year = extra.year;
  if (extra.coverUrl) value.coverUrl = extra.coverUrl;
  return value;
}

export function parseGoogleBooks(body: unknown): BookSearchResult[] {
  if (!record(body) || !Array.isArray(body.items)) return [];
  return body.items.flatMap((item: unknown): BookSearchResult[] => {
    if (!record(item) || !record(item.volumeInfo)) return [];
    const info = item.volumeInfo;
    const title = clean(info.title);
    const key = clean(item.id);
    if (!title || !key) return [];
    const subtitle = clean(info.subtitle);
    const images = record(info.imageLinks) ? info.imageLinks : {};
    const authors = Array.isArray(info.authors)
      ? info.authors.filter((a: unknown) => typeof a === 'string')
      : [];
    return [
      result(
        {
          key: `google:${key}`,
          title: subtitle ? `${title}: ${subtitle}`.slice(0, 200) : title,
          source: 'google',
        },
        {
          author: clean(authors.join(', ')),
          pages: pageCount(info.pageCount),
          year: clean(info.publishedDate)?.slice(0, 4),
          coverUrl: https(images.thumbnail ?? images.smallThumbnail),
        },
      ),
    ];
  });
}

export function parseOpenLibrary(body: unknown): BookSearchResult[] {
  if (!record(body) || !Array.isArray(body.docs)) return [];
  return body.docs.flatMap((doc: unknown): BookSearchResult[] => {
    if (!record(doc)) return [];
    const title = clean(doc.title);
    const key = clean(doc.key);
    if (!title || !key) return [];
    const authors = Array.isArray(doc.author_name)
      ? doc.author_name.filter((a: unknown) => typeof a === 'string')
      : [];
    const cover =
      typeof doc.cover_i === 'number' && Number.isSafeInteger(doc.cover_i)
        ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
        : undefined;
    return [
      result(
        { key: `openlibrary:${key}`, title, source: 'openlibrary' },
        {
          author: clean(authors.slice(0, 3).join(', ')),
          pages: pageCount(doc.number_of_pages_median),
          year:
            typeof doc.first_publish_year === 'number'
              ? String(doc.first_publish_year)
              : undefined,
          coverUrl: cover,
        },
      ),
    ];
  });
}

async function request(fetcher: Fetcher, url: string): Promise<unknown> {
  const response = await fetcher(url, {
    signal: AbortSignal.timeout(TIMEOUT),
    credentials: 'omit',
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

/**
 * Busca pelo texto informado (título, autor ou ISBN). Tenta o Google Books e
 * recorre ao Open Library em falha ou ausência de resultados. Rejeita com
 * `BOOK_SEARCH_UNAVAILABLE` quando as duas fontes falham.
 */
export async function searchBooks(
  query: string,
  { fetcher = fetch }: { fetcher?: Fetcher } = {},
): Promise<BookSearchResult[]> {
  const text = query.trim().slice(0, 200);
  if (text.length < 2) return [];
  const q = encodeURIComponent(text);
  let googleFailed = false;
  try {
    const found = parseGoogleBooks(
      await request(
        fetcher,
        `https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=${BOOK_SEARCH_LIMIT}&printType=books`,
      ),
    );
    if (found.length) return found;
  } catch {
    googleFailed = true;
  }
  try {
    return parseOpenLibrary(
      await request(
        fetcher,
        `https://openlibrary.org/search.json?q=${q}&limit=${BOOK_SEARCH_LIMIT}&fields=key,title,author_name,number_of_pages_median,cover_i,first_publish_year`,
      ),
    );
  } catch {
    // Sem resultados no Google e Open Library indisponível: lista vazia.
    if (!googleFailed) return [];
    throw new Error(BOOK_SEARCH_UNAVAILABLE);
  }
}

/** Máximo de capas oferecidas na busca de capa. */
export const COVER_SEARCH_LIMIT = 16;

/**
 * Busca de capa (tela de edição do livro): consulta Google Books e Open
 * Library ao mesmo tempo para oferecer mais opções que o cadastro, mantém só
 * resultados com capa e descarta capas repetidas. Rejeita com
 * `BOOK_SEARCH_UNAVAILABLE` apenas quando as duas fontes falham.
 */
export async function searchCovers(
  query: string,
  { fetcher = fetch }: { fetcher?: Fetcher } = {},
): Promise<BookSearchResult[]> {
  const text = query.trim().slice(0, 200);
  if (text.length < 2) return [];
  const q = encodeURIComponent(text);
  const [google, openLibrary] = await Promise.allSettled([
    request(
      fetcher,
      `https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=${BOOK_SEARCH_LIMIT}&printType=books`,
    ).then(parseGoogleBooks),
    request(
      fetcher,
      `https://openlibrary.org/search.json?q=${q}&limit=${BOOK_SEARCH_LIMIT}&fields=key,title,author_name,number_of_pages_median,cover_i,first_publish_year`,
    ).then(parseOpenLibrary),
  ]);
  if (google.status === 'rejected' && openLibrary.status === 'rejected')
    throw new Error(BOOK_SEARCH_UNAVAILABLE);
  const seen = new Set<string>();
  return [google, openLibrary]
    .flatMap((outcome) => (outcome.status === 'fulfilled' ? outcome.value : []))
    .filter((item) => {
      if (!item.coverUrl || seen.has(item.coverUrl)) return false;
      seen.add(item.coverUrl);
      return true;
    })
    .slice(0, COVER_SEARCH_LIMIT);
}
