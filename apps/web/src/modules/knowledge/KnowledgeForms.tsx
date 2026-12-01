import { useState } from 'react';
import { CustomSelect } from '../../shared/components/CustomSelect';
import { CustomTimePicker } from '../../shared/components/CustomTimePicker';
import { durationMinutes, minutesToDuration } from '../../shared/dates/time';
import { plural } from '../../shared/lib/plural';
import { formNumber, formText, newId } from '../records/form';
import { Actions, DateField, Field, RecordForm } from '../records/RecordUI';
import type { RecordCommand } from '../records/types';
import { BookCover } from './BookCover';
import { BookTitleField } from './BookTitleField';
import { CoverSearch } from './CoverSearch';
import {
  bookProgress,
  bookUnit,
  bookUnitKind,
  bookUnitsFor,
  defaultBookUnit,
  formatMinutes,
  listenedFromPosition,
  readingEndPositions,
} from './calculations';
import {
  bookFormatLabels,
  bookFormats,
  bookUnitLabels,
  KNOWLEDGE_NOTES_MAX,
  studyKindLabels,
  studyKinds,
  type Book,
  type BookFormat,
  type BookUnit,
  type ReadingEntry,
  type StudyKind,
  type StudySession,
} from './types';

/** Texto opcional do formulário: ausente quando vazio. */
function optional(data: FormData, name: string) {
  const value = formText(data, name);
  return value ? value : undefined;
}

const totalLabels: Record<BookUnit, string> = {
  pages: 'Total de páginas',
  chapters: 'Total de capítulos',
  minutes: 'Duração total do audiolivro',
};
/** Audiolivros longos passam de 24 h: duração total até 99 h 59 min. */
const AUDIO_MAX_HOURS = 99;
const amountLabels: Record<BookUnit, string> = {
  pages: 'Páginas lidas neste registro',
  chapters: 'Capítulos lidos neste registro',
  minutes: 'Parei em',
};
const amountHints: Record<BookUnit, string> = {
  pages: 'Informe as páginas lidas nesta sessão, não a página atual do livro.',
  chapters:
    'Informe os capítulos lidos nesta sessão, não o capítulo atual do livro.',
  minutes:
    'Informe a posição do audiolivro em que você parou; o app calcula quanto ouviu.',
};

/**
 * Formulários de livro e leitura compartilhados pela página Conhecimento e
 * pelas Ações rápidas: mesmos comandos (`saveBook`, `saveReading`) e mesmas
 * validações (o comando recusa leituras acima do total de páginas).
 */
export function BookForm({
  book,
  run,
  onSaved,
  onCancel,
  cancelLabel,
  coverSearch = false,
}: {
  book?: Book | undefined;
  run: (command: RecordCommand) => string | null;
  /** Recebe o ID do livro salvo (novo ou editado). */
  onSaved?: (id: string) => void;
  onCancel?: (() => void) | undefined;
  cancelLabel?: string;
  /** Oferece “Procurar capa” (tela de edição do livro). */
  coverSearch?: boolean;
}) {
  // Controlados para que a busca de metadados possa preencher os campos.
  const [title, setTitle] = useState(book?.title ?? '');
  const [author, setAuthor] = useState(book?.author ?? '');
  const [format, setFormat] = useState<BookFormat>(book?.format ?? 'print');
  const [total, setTotal] = useState(book ? String(book.totalPages) : '');
  const [coverUrl, setCoverUrl] = useState(book?.coverUrl ?? '');
  const [unit, setUnit] = useState<BookUnit>(
    book ? bookUnitKind(book) : 'pages',
  );
  function chooseFormat(next: BookFormat) {
    setFormat(next);
    // Mantém capítulos; troca páginas ↔ minutos junto com o formato.
    if (!bookUnitsFor(next).includes(unit)) setUnit(defaultBookUnit(next));
  }
  return (
    <RecordForm
      title={book ? 'Editar livro' : 'Cadastrar livro'}
      onSubmit={(data) => {
        if (unit === 'minutes' && !(Number(total) > 0))
          return 'Escolha a duração total do audiolivro.';
        const id = book?.id ?? newId();
        const value: Book = {
          id,
          title: formText(data, 'title'),
          totalPages: formNumber(data, 'totalPages'),
        };
        const chosenAuthor = optional(data, 'author');
        const edition = optional(data, 'edition');
        const chosenCover = optional(data, 'coverUrl');
        const notes = optional(data, 'notes');
        if (chosenAuthor) value.author = chosenAuthor;
        if (format !== 'print') value.format = format;
        if (unit !== defaultBookUnit(format)) value.unit = unit;
        if (edition) value.edition = edition;
        if (chosenCover) value.coverUrl = chosenCover;
        if (notes) value.notes = notes;
        const error = run({ type: 'saveBook', value });
        if (!error) onSaved?.(id);
        return error;
      }}
    >
      <div className="book-form__identity">
        <BookCover url={coverUrl || undefined} />
        <div>
          <BookTitleField
            value={title}
            onChange={setTitle}
            onPick={(result) => {
              setTitle(result.title);
              setAuthor(result.author ?? '');
              if (result.pages && unit === 'pages')
                setTotal(String(result.pages));
              setCoverUrl(result.coverUrl ?? '');
            }}
          />
          {coverUrl && (
            <button
              type="button"
              className="text-action"
              onClick={() => setCoverUrl('')}
            >
              Remover capa
            </button>
          )}
        </div>
      </div>
      {coverSearch && (
        <CoverSearch
          defaultQuery={[title, author].filter((text) => text.trim()).join(' ')}
          current={coverUrl}
          onChoose={setCoverUrl}
        />
      )}
      <input type="hidden" name="coverUrl" value={coverUrl} />
      <Field label="Autor (opcional)">
        <input
          name="author"
          maxLength={200}
          value={author}
          onChange={(event) => setAuthor(event.target.value)}
        />
      </Field>
      <Field label="Versão ou edição (opcional)">
        <input
          name="edition"
          maxLength={100}
          placeholder="Ex.: NTLH, 2ª edição"
          defaultValue={book?.edition}
        />
      </Field>
      <Field label="Formato">
        <CustomSelect
          label="Formato"
          value={format}
          onChange={chooseFormat}
          options={bookFormats.map((item) => ({
            value: item,
            label: bookFormatLabels[item],
          }))}
        />
      </Field>
      <Field label="Registrar progresso por">
        <CustomSelect
          label="Registrar progresso por"
          value={unit}
          onChange={setUnit}
          options={bookUnitsFor(format).map((item) => ({
            value: item,
            label: bookUnitLabels[item],
          }))}
        />
      </Field>
      <Field label={totalLabels[unit]}>
        {unit === 'minutes' ? (
          <>
            {/* Seletor oficial de duração; o total é gravado em minutos. */}
            <CustomTimePicker
              label={totalLabels.minutes}
              mode="duration"
              maxHours={AUDIO_MAX_HOURS}
              required
              value={
                Number(total) > 0
                  ? minutesToDuration(Number(total), AUDIO_MAX_HOURS)
                  : ''
              }
              onChange={(value) =>
                setTotal(String(durationMinutes(value) ?? ''))
              }
            />
            <input type="hidden" name="totalPages" value={total} />
          </>
        ) : (
          <input
            name="totalPages"
            type="number"
            inputMode="numeric"
            min="1"
            max="1000000"
            step="1"
            required
            placeholder={unit === 'chapters' ? 'Ex.: 1189' : 'Ex.: 320'}
            value={total}
            onChange={(event) => setTotal(event.target.value)}
          />
        )}
      </Field>
      {unit === 'chapters' && (
        <p className="record-hint">
          Informe o total de capítulos do que você vai ler. Ex.: a Bíblia de 66
          livros tem 1.189 capítulos.
        </p>
      )}
      <Field label="Anotações e aprendizados (opcional)">
        <textarea
          className="knowledge-notes"
          name="notes"
          maxLength={KNOWLEDGE_NOTES_MAX}
          defaultValue={book?.notes}
        />
      </Field>
      <Actions
        submit={book ? 'Salvar livro' : 'Adicionar livro'}
        onCancel={onCancel}
        {...(cancelLabel ? { cancel: cancelLabel } : {})}
      />
    </RecordForm>
  );
}

export function ReadingForm({
  books,
  readings,
  reading,
  defaultBookId,
  defaultPages,
  defaultDate,
  today,
  run,
  onSaved,
  onCancel,
  cancelLabel,
  singleAsText = false,
}: {
  /** Livros oferecidos na escolha. */
  books: readonly Book[];
  readings: readonly ReadingEntry[];
  reading?: ReadingEntry | undefined;
  defaultBookId?: string | undefined;
  defaultPages?: number | undefined;
  defaultDate?: string | undefined;
  today: string;
  run: (command: RecordCommand) => string | null;
  onSaved?: () => void;
  onCancel?: (() => void) | undefined;
  cancelLabel?: string;
  /** Com um único livro, mostra o título em vez da seleção. */
  singleAsText?: boolean;
}) {
  const single = singleAsText && books.length === 1 ? books[0] : undefined;
  const [chosenId, setChosenId] = useState(
    reading?.bookId ?? defaultBookId ?? books[0]?.id ?? '',
  );
  const selected =
    single ??
    books.find((item) => item.id === chosenId) ??
    (books[0] as Book | undefined);
  const kind = selected ? bookUnitKind(selected) : 'pages';
  // Audiolivro: a pessoa informa onde parou (posição); o app calcula o tempo
  // ouvido a partir do que já estava registrado.
  // Novo registro: parte do total já ouvido. Correção: parte de onde a
  // sessão começou (soma das anteriores), como no Histórico de leitura.
  const audioBefore =
    selected && kind === 'minutes'
      ? reading
        ? (readingEndPositions(
            readings.filter((entry) => entry.bookId === selected.id),
          ).get(reading.id) ?? reading.pages) - reading.pages
        : listenedFromPosition(selected, readings, 0).before
      : 0;
  const [position, setPosition] = useState(
    reading && kind === 'minutes'
      ? minutesToDuration(audioBefore + reading.pages, AUDIO_MAX_HOURS)
      : '',
  );
  const positionMinutes = durationMinutes(position);
  const listened =
    positionMinutes === null ? null : positionMinutes - audioBefore;
  const unit = selected ? bookUnit(selected) : (['página', 'páginas'] as const);
  const remaining =
    selected && !reading ? bookProgress(selected, readings).remaining : null;
  return (
    <RecordForm
      title={reading ? 'Corrigir leitura' : 'Registrar leitura'}
      onSubmit={(data) => {
        if (kind === 'minutes' && selected) {
          if (positionMinutes === null) return 'Escolha onde você parou.';
          if (positionMinutes > selected.totalPages)
            return `A posição passa do fim do audiolivro (${formatMinutes(selected.totalPages)}).`;
          if (listened === null || listened <= 0)
            return `Escolha uma posição depois de ${formatMinutes(audioBefore)}, onde você já estava.`;
        }
        const error = run({
          type: 'saveReading',
          value: {
            id: reading?.id ?? newId(),
            bookId: formText(data, 'bookId'),
            pages: formNumber(data, 'pages'),
            date: formText(data, 'date'),
          },
        });
        if (!error) onSaved?.();
        return error;
      }}
    >
      {single ? (
        <div className="record-field">
          <span>Livro da leitura</span>
          <strong className="reading-book-title">{single.title}</strong>
          <input type="hidden" name="bookId" value={single.id} />
        </div>
      ) : (
        <Field label="Livro da leitura">
          <CustomSelect
            label="Livro da leitura"
            name="bookId"
            value={selected?.id}
            onChange={(id) => {
              setChosenId(id);
              setPosition('');
            }}
            options={books.map((item) => ({
              value: item.id,
              label: item.title,
              icon: 'book',
              area: 'Conhecimento',
            }))}
          />
        </Field>
      )}
      <Field label={amountLabels[kind]}>
        {kind === 'minutes' ? (
          <>
            <CustomTimePicker
              label={amountLabels.minutes}
              mode="duration"
              maxHours={AUDIO_MAX_HOURS}
              required
              value={position}
              onChange={setPosition}
            />
            <input
              type="hidden"
              name="pages"
              value={listened !== null && listened > 0 ? listened : ''}
            />
          </>
        ) : (
          <input
            name="pages"
            type="number"
            inputMode="numeric"
            min="1"
            step="1"
            required
            placeholder={kind === 'chapters' ? 'Ex.: 3' : 'Ex.: 20'}
            defaultValue={reading?.pages ?? defaultPages}
          />
        )}
      </Field>
      {kind === 'minutes' && selected && (
        <p className="record-hint reading-position" aria-live="polite">
          {listened !== null && listened > 0 ? (
            <>
              Nesta sessão: <strong>{formatMinutes(listened)}</strong> ouvidos
              (de {formatMinutes(audioBefore)} até{' '}
              {formatMinutes(positionMinutes!)}).
            </>
          ) : (
            `Você estava em ${formatMinutes(audioBefore)} de ${formatMinutes(selected.totalPages)}.`
          )}
        </p>
      )}
      <DateField today={today} value={reading?.date ?? defaultDate} />
      <p className="record-hint">
        {amountHints[kind]}
        {remaining !== null &&
          kind !== 'minutes' &&
          ` Restam ${plural(remaining, unit[0], unit[1])}.`}
      </p>
      <Actions
        submit={reading ? 'Salvar leitura' : 'Adicionar leitura'}
        onCancel={onCancel}
        {...(cancelLabel ? { cancel: cancelLabel } : {})}
      />
    </RecordForm>
  );
}

/** Sessão de estudo fora da biblioteca: idioma, curso, podcast, artigo etc. */
export function StudySessionForm({
  session,
  today,
  run,
  onSaved,
  onCancel,
}: {
  session?: StudySession | undefined;
  today: string;
  run: (command: RecordCommand) => string | null;
  onSaved?: () => void;
  onCancel?: (() => void) | undefined;
}) {
  // Duração no seletor oficial (modo duração), guardada em minutos.
  const [duration, setDuration] = useState(
    session ? minutesToDuration(session.minutes) : '',
  );
  return (
    <RecordForm
      title={
        session ? 'Corrigir sessão de estudo' : 'Registrar sessão de estudo'
      }
      onSubmit={(data) => {
        const minutes = durationMinutes(duration);
        if (!minutes) return 'Escolha a duração da sessão.';
        const value: StudySession = {
          id: session?.id ?? newId(),
          date: formText(data, 'date'),
          kind: formText(data, 'kind') as StudyKind,
          subject: formText(data, 'subject'),
          minutes,
        };
        const notes = optional(data, 'notes');
        if (notes) value.notes = notes;
        const error = run({ type: 'saveStudySession', value });
        if (!error) onSaved?.();
        return error;
      }}
    >
      <Field label="Tipo de estudo">
        <CustomSelect
          label="Tipo de estudo"
          name="kind"
          defaultValue={session?.kind ?? 'language'}
          options={studyKinds.map((kind) => ({
            value: kind,
            label: studyKindLabels[kind],
          }))}
        />
      </Field>
      <Field label="Assunto">
        <input
          name="subject"
          required
          maxLength={200}
          placeholder="Ex.: Inglês, curso de Python"
          defaultValue={session?.subject}
        />
      </Field>
      <Field label="Duração da sessão">
        <CustomTimePicker
          label="Duração da sessão"
          mode="duration"
          required
          value={duration}
          onChange={setDuration}
        />
      </Field>
      <DateField today={today} value={session?.date} />
      <Field label="Anotações e aprendizados (opcional)">
        <textarea
          className="knowledge-notes"
          name="notes"
          maxLength={KNOWLEDGE_NOTES_MAX}
          defaultValue={session?.notes}
        />
      </Field>
      <p className="record-hint">
        Uma sessão conta como um dia de Conhecimento, assim como uma leitura.
      </p>
      <Actions
        submit={session ? 'Salvar sessão' : 'Adicionar sessão'}
        onCancel={onCancel}
      />
    </RecordForm>
  );
}
