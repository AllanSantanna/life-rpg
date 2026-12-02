import { describe, expect, it, vi } from 'vitest';
import { applyRecordCommand, isLifeRecords } from '../records/commands';
import { emptyRecords, type LifeRecords } from '../records/types';
import type { RecordCommand } from '../records/types';
import { projectEffortActivities, recordReward } from '../records/progression';
import { assertPillarCommand } from '../records/pillarModules';
import { indexActivities } from '../statistics/aggregation';
import { voiceContext } from '../voice-commands/commands';
import {
  bookFinishedOn,
  bookPace,
  booksPerYear,
  formatMinutes,
  listenedFromPosition,
  quickSteps,
  readingAmount,
  readingEndPositions,
  readingStats,
} from './calculations';
import {
  BOOK_SEARCH_UNAVAILABLE,
  isCoverUrl,
  parseGoogleBooks,
  parseOpenLibrary,
  searchBooks,
  searchCovers,
} from './bookSearch';
import {
  createInitialPlayerState,
  isPlayerState,
  migratePlayerState,
} from '../../app/playerState';

const today = '2026-11-20';
const apply = (records: LifeRecords, command: RecordCommand) =>
  applyRecordCommand(records, command, today);
const session = (id: string, date = today, minutes = 30) =>
  ({
    type: 'saveStudySession',
    value: { id, date, kind: 'language', subject: 'Inglês', minutes },
  }) as const;

describe('Sessões de estudo', () => {
  it('cria, corrige e exclui sessões com validação', () => {
    let records = apply(emptyRecords(), session('s1'));
    expect(records.studySessions).toEqual([
      {
        id: 's1',
        date: today,
        kind: 'language',
        subject: 'Inglês',
        minutes: 30,
      },
    ]);
    records = apply(records, {
      type: 'saveStudySession',
      value: {
        id: 's1',
        date: today,
        kind: 'course',
        subject: 'Python',
        minutes: 45,
        notes: 'Listas e dicionários.',
      },
    });
    expect(records.studySessions).toHaveLength(1);
    expect(records.studySessions![0]!.notes).toBe('Listas e dicionários.');
    records = apply(records, { type: 'deleteStudySession', id: 's1' });
    expect(records.studySessions).toEqual([]);
    expect(() =>
      apply(records, { type: 'deleteStudySession', id: 'ausente' }),
    ).toThrow('Sessão de estudo não encontrada.');
  });
  it('recusa duração fora do limite, tipo desconhecido, data futura e anotação vazia', () => {
    expect(() => apply(emptyRecords(), session('s', today, 0))).toThrow();
    expect(() => apply(emptyRecords(), session('s', today, 1441))).toThrow();
    expect(() => apply(emptyRecords(), session('s', '2026-11-21'))).toThrow(
      'Informe uma data válida até hoje.',
    );
    expect(() =>
      apply(emptyRecords(), {
        type: 'saveStudySession',
        value: {
          id: 's',
          date: today,
          kind: 'dança' as never,
          subject: 'Inglês',
          minutes: 30,
        },
      }),
    ).toThrow();
    expect(
      isLifeRecords({
        ...emptyRecords(),
        studySessions: [
          {
            id: 's',
            date: today,
            kind: 'study',
            subject: 'Física',
            minutes: 10,
            notes: '   ',
          },
        ],
      }),
    ).toBe(false);
  });
  it('conta como um dia de Conhecimento, sem somar com a leitura do mesmo dia', () => {
    let records = apply(emptyRecords(), session('s1'));
    expect(recordReward(records, [], today)).toBe(100);
    records = apply(records, session('s2'));
    expect(recordReward(records, [], today)).toBe(100);
    records = apply(records, {
      type: 'saveBook',
      value: { id: 'b', title: 'Livro', totalPages: 100 },
    });
    records = apply(records, {
      type: 'saveReading',
      value: { id: 'r', bookId: 'b', pages: 10, date: today },
    });
    expect(recordReward(records, [], today)).toBe(100);
    records = apply(records, session('s3', '2026-11-19'));
    expect(recordReward(records, [], today)).toBe(200);
    expect(
      projectEffortActivities([], [], records, today).filter(
        (activity) => activity.area === 'Conhecimento',
      ),
    ).toEqual([
      {
        id: 'Conhecimento:2026-11-20',
        area: 'Conhecimento',
        daysAgo: 0,
        effort: 1,
      },
      {
        id: 'Conhecimento:2026-11-19',
        area: 'Conhecimento',
        daysAgo: 1,
        effort: 1,
      },
    ]);
    // Pilar desativado: sem XP e sem novos registros.
    expect(recordReward(records, [], today, ['Treinos'])).toBe(0);
    expect(() =>
      assertPillarCommand({ disabledPillars: ['Conhecimento'] }, session('s4')),
    ).toThrow('O pilar Conhecimento está desativado');
  });
});

describe('Livros: formato, metadados e anotações', () => {
  it('aceita autor, formato, capa HTTPS e anotações; recusa capa sem HTTPS', () => {
    const records = apply(emptyRecords(), {
      type: 'saveBook',
      value: {
        id: 'b',
        title: 'Duna',
        totalPages: 680,
        author: 'Frank Herbert',
        format: 'ebook',
        coverUrl: 'https://covers.openlibrary.org/b/id/1-M.jpg',
        notes: 'Política e ecologia.',
      },
    });
    expect(records.books[0]).toMatchObject({ author: 'Frank Herbert' });
    expect(() =>
      apply(emptyRecords(), {
        type: 'saveBook',
        value: {
          id: 'b',
          title: 'Duna',
          totalPages: 680,
          coverUrl: 'http://exemplo.com/capa.jpg',
        },
      }),
    ).toThrow();
    expect(isCoverUrl('javascript:alert(1)')).toBe(false);
    expect(isCoverUrl(`https://a.b/${'x'.repeat(2100)}`)).toBe(false);
  });
  it('audiolivro mede minutos e não troca de unidade depois de registros', () => {
    let records = apply(emptyRecords(), {
      type: 'saveBook',
      value: { id: 'a', title: 'Sapiens', totalPages: 600, format: 'audio' },
    });
    records = apply(records, {
      type: 'saveReading',
      value: { id: 'r1', bookId: 'a', pages: 90, date: today },
    });
    expect(() =>
      apply(records, {
        type: 'saveReading',
        value: { id: 'r2', bookId: 'a', pages: 511, date: today },
      }),
    ).toThrow('O registro ultrapassa a duração do audiolivro.');
    expect(() =>
      apply(records, {
        type: 'saveBook',
        value: { id: 'a', title: 'Sapiens', totalPages: 600 },
      }),
    ).toThrow('não pode trocar a unidade de progresso');
    // Físico ↔ e-book mantém a unidade (páginas): permitido.
    records = apply(records, {
      type: 'saveBook',
      value: { id: 'p', title: 'Papel', totalPages: 100 },
    });
    records = apply(records, {
      type: 'saveReading',
      value: { id: 'r3', bookId: 'p', pages: 20, date: today },
    });
    expect(
      apply(records, {
        type: 'saveBook',
        value: { id: 'p', title: 'Papel', totalPages: 100, format: 'ebook' },
      }).books.find((book) => book.id === 'p')?.format,
    ).toBe('ebook');
    const stats = readingStats(records.books, records.readings, today, [
      {
        id: 's',
        date: today,
        kind: 'podcast',
        subject: 'História',
        minutes: 15,
      },
    ]);
    expect(stats).toMatchObject({
      total: 20,
      weekly: 20,
      weeklyMinutes: 105,
      monthlyMinutes: 105,
    });
  });
  it('registra por capítulos em qualquer formato, com versão, sem misturar com páginas', () => {
    let records = apply(emptyRecords(), {
      type: 'saveBook',
      value: {
        id: 'biblia',
        title: 'Bíblia Sagrada',
        totalPages: 1189,
        unit: 'chapters',
        edition: 'NTLH',
        format: 'ebook',
      },
    });
    records = apply(records, {
      type: 'saveReading',
      value: { id: 'c1', bookId: 'biblia', pages: 3, date: today },
    });
    expect(() =>
      apply(records, {
        type: 'saveReading',
        value: { id: 'c2', bookId: 'biblia', pages: 1187, date: today },
      }),
    ).toThrow('A leitura ultrapassa o total de capítulos do livro.');
    expect(() =>
      apply(records, {
        type: 'saveBook',
        value: { id: 'biblia', title: 'Bíblia Sagrada', totalPages: 2 },
      }),
    ).toThrow('não pode trocar a unidade de progresso');
    expect(() =>
      apply(records, {
        type: 'saveBook',
        value: {
          id: 'biblia',
          title: 'Bíblia Sagrada',
          totalPages: 2,
          unit: 'chapters',
        },
      }),
    ).toThrow('O total do livro não pode ser menor que os capítulos já lidos.');
    // Audiolivro também pode usar capítulos.
    records = apply(records, {
      type: 'saveBook',
      value: {
        id: 'a',
        title: 'Áudio',
        totalPages: 20,
        format: 'audio',
        unit: 'chapters',
      },
    });
    // Unidade incompatível com o formato é recusada.
    for (const value of [
      { id: 'x', title: 'X', totalPages: 10, unit: 'minutes' as const },
      {
        id: 'y',
        title: 'Y',
        totalPages: 10,
        format: 'audio' as const,
        unit: 'pages' as const,
      },
    ])
      expect(() => apply(records, { type: 'saveBook', value })).toThrow(
        'Escolha uma unidade de progresso válida',
      );
    expect(
      isLifeRecords({
        ...records,
        books: [{ ...records.books[0]!, edition: ' ' }],
        readings: [],
      }),
    ).toBe(false);
    expect(readingStats(records.books, records.readings, today)).toMatchObject({
      weekly: 0,
      weeklyChapters: 3,
      monthlyChapters: 3,
      weeklyMinutes: 0,
    });
    expect(bookPace(records.books[0]!, records.readings, today).perDay).toBe(
      3 / 14,
    );
    const day = indexActivities(records).get(today)!;
    expect(day.pillars.Conhecimento.details).toEqual([
      'Leitura: Bíblia Sagrada · 3 capítulos',
    ]);
    expect(day.pillars.Conhecimento.intensity).toBe(3);
    // Comando por voz registra páginas: só oferece livros em páginas.
    records = apply(records, {
      type: 'saveBook',
      value: { id: 'p', title: 'Papel', totalPages: 100 },
    });
    expect(voiceContext(records, today).books.map((book) => book.id)).toEqual([
      'p',
    ]);
  });
  it('calcula o tempo ouvido pela posição em que o ouvinte parou', () => {
    const book = {
      id: 'a',
      title: 'Áudio',
      totalPages: 600,
      format: 'audio' as const,
    };
    const readings = [
      { id: 'r1', bookId: 'a', pages: 100, date: today },
      { id: 'r2', bookId: 'a', pages: 50, date: today },
      { id: 'x', bookId: 'outro', pages: 999, date: today },
    ];
    expect(listenedFromPosition(book, readings, 200)).toEqual({
      before: 150,
      listened: 50,
    });
    // Na correção, a própria leitura não conta como “antes”.
    expect(listenedFromPosition(book, readings, 200, 'r2')).toEqual({
      before: 100,
      listened: 100,
    });
    expect(listenedFromPosition(book, readings, 120).listened).toBe(-30);
    // Posição ao fim de cada sessão, por livro e em ordem de data.
    const ends = readingEndPositions([
      { id: 'b', bookId: 'a', pages: 45, date: '2026-11-12' },
      { id: 'a', bookId: 'a', pages: 140, date: '2026-11-10' },
      { id: 'c', bookId: 'z', pages: 7, date: '2026-11-11' },
    ]);
    expect(Object.fromEntries(ends)).toEqual({ a: 140, b: 185, c: 7 });
    // Mesmo dia: vale a ordem de registro, independente do ID.
    const sameDay = readingEndPositions([
      { id: 'z-primeira', bookId: 'a', pages: 140, date: '2026-11-13' },
      { id: 'a-segunda', bookId: 'a', pages: 45, date: '2026-11-13' },
    ]);
    expect(Object.fromEntries(sameDay)).toEqual({
      'z-primeira': 140,
      'a-segunda': 185,
    });
    expect(readingAmount(book, 140)).toBe('2 h 20 min');
    expect(readingAmount({ unit: 'chapters' }, 1)).toBe('1 capítulo');
    expect(readingAmount(undefined, 12)).toBe('12 páginas');
  });
  it('calcula ritmo de 14 dias e previsão de término', () => {
    let records = apply(emptyRecords(), {
      type: 'saveBook',
      value: { id: 'b', title: 'Livro', totalPages: 300 },
    });
    records = apply(records, {
      type: 'saveReading',
      value: { id: 'r1', bookId: 'b', pages: 70, date: '2026-11-10' },
    });
    records = apply(records, {
      type: 'saveReading',
      value: { id: 'r2', bookId: 'b', pages: 70, date: today },
    });
    // Leitura antiga fora da janela não entra no ritmo.
    records = apply(records, {
      type: 'saveReading',
      value: { id: 'r0', bookId: 'b', pages: 20, date: '2026-10-01' },
    });
    const pace = bookPace(records.books[0]!, records.readings, today);
    expect(pace.perDay).toBe(10);
    expect(pace.finishOn).toBe('2026-12-04');
    expect(bookPace(records.books[0]!, records.readings, '2026-12-31')).toEqual(
      { perDay: 0, finishOn: null },
    );
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(120)).toBe('2 h');
    expect(formatMinutes(95)).toBe('1 h 35 min');
  });
  it('mostra sessões e audiolivros no calendário de atividades', () => {
    let records = apply(emptyRecords(), session('s1', today, 45));
    records = apply(records, {
      type: 'saveBook',
      value: { id: 'a', title: 'Sapiens', totalPages: 600, format: 'audio' },
    });
    records = apply(records, {
      type: 'saveReading',
      value: { id: 'r', bookId: 'a', pages: 20, date: today },
    });
    const day = indexActivities(records).get(today)!;
    expect(day.pillars.Conhecimento.details).toEqual([
      'Audiolivro: Sapiens · 20 min',
      'Idioma: Inglês · 45 min',
    ]);
    expect(day.pillars.Conhecimento.intensity).toBe(4);
  });
});

describe('Lendo agora e livros por ano', () => {
  it('oferece incrementos pela unidade, limitados ao que falta', () => {
    const paged = { id: 'p', title: 'P', totalPages: 300 };
    expect(quickSteps(paged, 300)).toEqual([5, 10, 20]);
    expect(quickSteps(paged, 12)).toEqual([5, 10]);
    expect(quickSteps(paged, 3)).toEqual([3]);
    expect(quickSteps(paged, 0)).toEqual([]);
    expect(quickSteps({ ...paged, unit: 'chapters' as const }, 1189)).toEqual([
      1, 3,
    ]);
    expect(quickSteps({ ...paged, format: 'audio' as const }, 600)).toEqual([
      15, 30,
    ]);
  });
  it('conta livros por ano somando importados e concluídos, sem pular anos', () => {
    let records = apply(emptyRecords(), {
      type: 'saveBook',
      value: { id: 'b', title: 'Livro', totalPages: 100 },
    });
    records = apply(records, {
      type: 'saveReading',
      value: { id: 'r1', bookId: 'b', pages: 60, date: '2025-12-20' },
    });
    expect(bookFinishedOn(records.books[0]!, records.readings)).toBeNull();
    records = apply(records, {
      type: 'saveReading',
      value: { id: 'r2', bookId: 'b', pages: 40, date: '2026-01-05' },
    });
    expect(bookFinishedOn(records.books[0]!, records.readings)).toBe(
      '2026-01-05',
    );
    expect(
      booksPerYear(records.books, records.readings, [
        { year: 2023 },
        { year: 2023 },
        { year: 2026 },
      ]),
    ).toEqual([
      { year: 2023, total: 2, imported: 2, library: 0 },
      { year: 2024, total: 0, imported: 0, library: 0 },
      { year: 2025, total: 0, imported: 0, library: 0 },
      { year: 2026, total: 2, imported: 1, library: 1 },
    ]);
    expect(booksPerYear([], [], [])).toEqual([]);
  });
});

describe('Busca de metadados', () => {
  const google = {
    items: [
      {
        id: 'g1',
        volumeInfo: {
          title: 'Dom Casmurro',
          authors: ['Machado de Assis'],
          pageCount: 256,
          publishedDate: '1899-01-01',
          imageLinks: {
            thumbnail:
              'http://books.google.com/books/content?id=g1&printsec=frontcover&img=1&zoom=1&edge=curl',
          },
        },
      },
      { id: 'sem-titulo', volumeInfo: {} },
    ],
  };
  const openLibrary = {
    docs: [
      {
        key: '/works/OL1W',
        title: 'Dom Casmurro',
        author_name: ['Machado de Assis'],
        number_of_pages_median: 240,
        cover_i: 42,
        first_publish_year: 1899,
      },
    ],
  };
  const reply = (body: unknown, ok = true) =>
    Promise.resolve({
      ok,
      status: ok ? 200 : 429,
      json: () => Promise.resolve(body),
    } as Response);

  it('normaliza Google Books com capa HTTPS e descarta itens sem título', () => {
    expect(parseGoogleBooks(google)).toEqual([
      {
        key: 'google:g1',
        title: 'Dom Casmurro',
        author: 'Machado de Assis',
        pages: 256,
        year: '1899',
        coverUrl:
          'https://books.google.com/books/content?id=g1&printsec=frontcover&img=1&zoom=1',
        source: 'google',
      },
    ]);
    expect(parseGoogleBooks({ nada: true })).toEqual([]);
  });
  it('normaliza Open Library com a URL de capa do serviço', () => {
    expect(parseOpenLibrary(openLibrary)).toEqual([
      {
        key: 'openlibrary:/works/OL1W',
        title: 'Dom Casmurro',
        author: 'Machado de Assis',
        pages: 240,
        year: '1899',
        coverUrl: 'https://covers.openlibrary.org/b/id/42-M.jpg',
        source: 'openlibrary',
      },
    ]);
  });
  it('usa o Google primeiro e recorre ao Open Library em falha ou sem resultados', async () => {
    const fetcher = vi.fn((url: string) =>
      url.includes('googleapis') ? reply(google) : reply(openLibrary),
    );
    const first = await searchBooks('dom casmurro', {
      fetcher: fetcher as never,
    });
    expect(first[0]?.source).toBe('google');
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]![0]).toContain('q=dom%20casmurro');

    const quota = vi.fn((url: string) =>
      url.includes('googleapis') ? reply({}, false) : reply(openLibrary),
    );
    expect(
      (await searchBooks('dom casmurro', { fetcher: quota as never }))[0]
        ?.source,
    ).toBe('openlibrary');

    const empty = vi.fn((url: string) =>
      url.includes('googleapis') ? reply({ items: [] }) : reply(openLibrary),
    );
    expect(
      await searchBooks('dom casmurro', { fetcher: empty as never }),
    ).toHaveLength(1);
  });
  it('falha com mensagem clara só quando as duas fontes falham', async () => {
    const offline = vi.fn(() => Promise.reject(new TypeError('offline')));
    await expect(
      searchBooks('dom casmurro', { fetcher: offline as never }),
    ).rejects.toThrow(BOOK_SEARCH_UNAVAILABLE);
    expect(await searchBooks(' a ', { fetcher: offline as never })).toEqual([]);
    expect(offline).toHaveBeenCalledTimes(2);
  });
  it('busca capas nas duas fontes, só com capa e sem repetir', async () => {
    const both = vi.fn((url: string) =>
      url.includes('googleapis')
        ? reply({
            items: [
              ...google.items,
              // Mesma capa em outro volume: aparece uma vez só.
              {
                id: 'g2',
                volumeInfo: {
                  title: 'Dom Casmurro (outra edição)',
                  imageLinks: google.items[0]!.volumeInfo.imageLinks,
                },
              },
              { id: 'g3', volumeInfo: { title: 'Sem capa' } },
            ],
          })
        : reply(openLibrary),
    );
    const covers = await searchCovers('dom casmurro', {
      fetcher: both as never,
    });
    expect(both).toHaveBeenCalledTimes(2);
    expect(covers.map((item) => item.key)).toEqual([
      'google:g1',
      'openlibrary:/works/OL1W',
    ]);
    // Uma fonte fora do ar não impede as capas da outra.
    const half = vi.fn((url: string) =>
      url.includes('googleapis')
        ? Promise.reject(new TypeError('offline'))
        : reply(openLibrary),
    );
    expect(
      await searchCovers('dom casmurro', { fetcher: half as never }),
    ).toHaveLength(1);
    const offline = vi.fn(() => Promise.reject(new TypeError('offline')));
    await expect(
      searchCovers('dom casmurro', { fetcher: offline as never }),
    ).rejects.toThrow(BOOK_SEARCH_UNAVAILABLE);
  });
});

describe('Armazenamento v10', () => {
  it('migra a v9 sem alterar os dados e valida os campos novos', () => {
    const v9 = createInitialPlayerState();
    v9.records = apply(emptyRecords(), {
      type: 'saveBook',
      value: { id: 'b', title: 'Livro', totalPages: 10 },
    });
    const migrated = migratePlayerState(9, structuredClone(v9));
    expect(migrated).toEqual(v9);
    expect(migratePlayerState(9, { quebrado: true })).toBeNull();
    const withSessions = {
      ...v9,
      records: apply(v9.records, session('s1')),
    };
    expect(isPlayerState(withSessions)).toBe(true);
  });
});
