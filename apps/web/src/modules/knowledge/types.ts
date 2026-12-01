/**
 * Formato do livro. Ausente equivale a `print` (registros anteriores à v10).
 * `totalPages` e `ReadingEntry.pages` guardam a quantidade na unidade de
 * progresso do livro (`BookUnit`): páginas, capítulos ou minutos. Os nomes
 * dos campos foram mantidos para preservar os registros existentes.
 */
export type BookFormat = 'print' | 'ebook' | 'audio';
export const bookFormats: readonly BookFormat[] = ['print', 'ebook', 'audio'];
export const bookFormatLabels: Record<BookFormat, string> = {
  print: 'Físico',
  ebook: 'E-book',
  audio: 'Audiolivro',
};
/**
 * Unidade de progresso escolhida pelo leitor. Ausente: minutos no audiolivro,
 * páginas nos demais formatos. Capítulos valem para qualquer formato.
 */
export type BookUnit = 'pages' | 'chapters' | 'minutes';
export const bookUnitLabels: Record<BookUnit, string> = {
  pages: 'Páginas',
  chapters: 'Capítulos',
  minutes: 'Minutos',
};
export interface Book {
  id: string;
  title: string;
  /** Total na unidade de progresso (páginas, capítulos ou minutos). */
  totalPages: number;
  author?: string;
  format?: BookFormat;
  /** Gravada só quando difere do padrão do formato. */
  unit?: BookUnit;
  /** Versão, tradução ou edição (ex.: NTLH). */
  edition?: string;
  /** Capa obtida pela busca de metadados (HTTPS). */
  coverUrl?: string;
  /** Anotações e aprendizados do leitor. */
  notes?: string;
}
export interface ReadingEntry {
  id: string;
  bookId: string;
  date: string;
  /** Quantidade na unidade do livro: páginas, capítulos ou minutos. */
  pages: number;
}

/** Tipos de sessão de estudo fora da biblioteca (v10). */
export type StudyKind =
  'language' | 'course' | 'study' | 'podcast' | 'article' | 'video' | 'other';
export const studyKinds: readonly StudyKind[] = [
  'language',
  'course',
  'study',
  'podcast',
  'article',
  'video',
  'other',
];
export const studyKindLabels: Record<StudyKind, string> = {
  language: 'Idioma',
  course: 'Curso',
  study: 'Estudo',
  podcast: 'Podcast',
  article: 'Artigo',
  video: 'Vídeo-aula',
  other: 'Outro',
};
export interface StudySession {
  id: string;
  date: string;
  kind: StudyKind;
  /** Assunto: idioma, nome do curso, tema estudado etc. */
  subject: string;
  minutes: number;
  notes?: string;
}
/** Limites de texto livre dos registros de Conhecimento. */
export const KNOWLEDGE_NOTES_MAX = 2000;
export const STUDY_MINUTES_MAX = 1440;

/**
 * Livro lido em anos anteriores, importado como registro histórico (v10).
 * Só guarda o ano: não dá XP, não entra no Radar, na classe nem nas
 * conquistas, e não faz parte da biblioteca em andamento.
 */
export interface PastRead {
  id: string;
  year: number;
  title: string;
  author?: string;
  coverUrl?: string;
}
export const PAST_READ_YEAR_MIN = 1900;
