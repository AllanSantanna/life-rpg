/**
 * Formato do livro. Ausente equivale a `print` (registros anteriores à v10).
 * Em `audio`, `totalPages` e `ReadingEntry.pages` guardam **minutos** (duração
 * total e minutos ouvidos); nos demais formatos, páginas. Os nomes dos campos
 * foram mantidos para preservar os registros existentes.
 */
export type BookFormat = 'print' | 'ebook' | 'audio';
export const bookFormats: readonly BookFormat[] = ['print', 'ebook', 'audio'];
export const bookFormatLabels: Record<BookFormat, string> = {
  print: 'Físico',
  ebook: 'E-book',
  audio: 'Audiolivro',
};
export interface Book {
  id: string;
  title: string;
  /** Páginas ou, em audiolivros, minutos de duração. */
  totalPages: number;
  author?: string;
  format?: BookFormat;
  /** Capa obtida pela busca de metadados (HTTPS). */
  coverUrl?: string;
  /** Anotações e aprendizados do leitor. */
  notes?: string;
}
export interface ReadingEntry {
  id: string;
  bookId: string;
  date: string;
  /** Páginas lidas ou, em audiolivros, minutos ouvidos. */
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
