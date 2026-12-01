import { ConfirmAction } from '../../shared/components/ConfirmAction';
import { useKnowledgeCommands } from './useKnowledgeCommands';
import { bookRemovalDetail } from './feedback';
import { FeedbackToast } from '../../shared/components/FeedbackToast';
import { newId } from '../records/form';
import { useState } from 'react';
import { ActionButton } from '../../shared/components/ActionButton';
import { FormDialog } from '../../shared/components/FormDialog';
import { Icon } from '../../shared/components/Icon';
import type { RecordPageProps } from '../records/types';
import { Empty, Summary } from '../records/RecordUI';
import { BookForm, ReadingForm, StudySessionForm } from './KnowledgeForms';
import { displayDate } from '../records/dates';
import {
  bookPace,
  bookProgress,
  bookUnit,
  bookUnitKind,
  formatMinutes,
  booksPerYear,
  PACE_WINDOW_DAYS,
  quickSteps,
  readingStats,
} from './calculations';
import { BooksPerYearChart } from './BooksPerYearChart';
import { BookProgress } from './BookProgress';
import { QuickAddButtons } from './QuickAddButtons';
import { plural } from '../../shared/lib/plural';
import { BookCover } from './BookCover';
import { PastReads } from './PastReads';
import { KnowledgeTimeline } from './KnowledgeTimeline';
import { bookFormatLabels, type Book } from './types';

/** Ritmo médio formatado (uma casa decimal abaixo de 10). */
function rate(value: number) {
  return value.toLocaleString('pt-BR', {
    maximumFractionDigits: value < 10 ? 1 : 0,
  });
}

/** Autor, versão e formato, quando informados. */
function identity(book: Book) {
  return [
    book.author,
    book.edition,
    book.format ? bookFormatLabels[book.format] : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Formulário aberto na janela: novo registro ou correção (`id`). */
type KnowledgeFormState =
  | { type: 'reading'; id?: string; bookId?: string }
  | { type: 'session'; id?: string }
  | { type: 'book' };
function formTitle(form: KnowledgeFormState) {
  if (form.type === 'book') return 'Cadastrar livro';
  if (form.type === 'reading')
    return form.id ? 'Corrigir leitura' : 'Registrar leitura';
  return form.id ? 'Corrigir sessão de estudo' : 'Registrar sessão de estudo';
}

export function KnowledgePage({
  records,
  today,
  onCommand,
  whenSaved,
  onEditBook,
}: RecordPageProps & {
  /** Abre a tela de edição do livro (`/conhecimento/livro/<id>`). */
  onEditBook?: (id: string) => void;
}) {
  // Formulários abrem numa janela, sob demanda (nada fica aberto na página).
  const [form, setForm] = useState<KnowledgeFormState | null>(null);
  const close = () => setForm(null);
  // Confirmação visual de cada registro, depois da gravação confirmada.
  const { run, toast, dismiss, highlight } = useKnowledgeCommands({
    records,
    onCommand,
    ...(whenSaved ? { whenSaved } : {}),
  });
  const sessions = records.studySessions ?? [];
  const reading =
    form?.type === 'reading' && form.id
      ? records.readings.find((item) => item.id === form.id)
      : undefined;
  const session =
    form?.type === 'session' && form.id
      ? sessions.find((item) => item.id === form.id)
      : undefined;
  const inProgress = records.books.filter(
    (item) => !bookProgress(item, records.readings).completed,
  );
  const stats = readingStats(records.books, records.readings, today, sessions);
  const booksYears = booksPerYear(
    records.books,
    records.readings,
    records.pastReads ?? [],
  );
  function paceText(item: Book) {
    const pace = bookPace(item, records.readings, today);
    const [one, many] = bookUnit(item);
    if (pace.perDay <= 0)
      return `Sem registros nos últimos ${PACE_WINDOW_DAYS} dias.`;
    const perDay = `${rate(pace.perDay)} ${pace.perDay === 1 ? one : many}/dia`;
    return pace.finishOn
      ? `Ritmo: ${perDay} · previsão de término em ${displayDate(pace.finishOn)}`
      : `Ritmo: ${perDay}`;
  }
  function removalDetail(item: Book) {
    const count = records.readings.filter(
      (entry) => entry.bookId === item.id,
    ).length;
    return bookRemovalDetail(item.title, count);
  }
  /** Lendo agora (em andamento, com botões rápidos) ou livros concluídos. */
  function bookSection(completed: boolean) {
    return (
      <section
        className="panel record-section"
        aria-label={completed ? 'Livros concluídos' : 'Lendo agora'}
      >
        <h2>{completed ? 'Livros concluídos' : 'Lendo agora'}</h2>
        <ul className="record-list">
          {records.books
            .filter(
              (item) =>
                bookProgress(item, records.readings).completed === completed,
            )
            .map((item) => {
              const progress = bookProgress(item, records.readings);
              const [one, many] = bookUnit(item);
              const audio = bookUnitKind(item) === 'minutes';
              return (
                <li
                  key={item.id}
                  className="book-row"
                  data-highlighted={highlight === item.id || undefined}
                >
                  <BookCover url={item.coverUrl} />
                  <div>
                    <strong>{item.title}</strong>
                    {identity(item) && <p>{identity(item)}</p>}
                    <BookProgress
                      label={`${audio ? 'Audição' : 'Leitura'} de ${item.title}`}
                      value={progress.pages}
                      max={item.totalPages}
                    >
                      {audio
                        ? `${formatMinutes(progress.pages)} / ${formatMinutes(item.totalPages)}`
                        : plural(
                            item.totalPages,
                            one,
                            many,
                            `${progress.pages} / ${item.totalPages}`,
                          )}{' '}
                      ·{' '}
                      {audio
                        ? `${formatMinutes(progress.remaining)} restantes`
                        : `${progress.remaining} restantes`}{' '}
                      · {progress.percent}%
                    </BookProgress>
                    {!completed && (
                      <p className="book-row__pace">{paceText(item)}</p>
                    )}
                    {!completed && (
                      <QuickAddButtons
                        title={item.title}
                        steps={quickSteps(item, progress.remaining)}
                        unit={[one, many]}
                        onAdd={(step) => quickAdd(item, step)}
                      />
                    )}
                    {item.notes && (
                      <details className="book-row__notes">
                        <summary>Anotações e aprendizados</summary>
                        <p>{item.notes}</p>
                      </details>
                    )}
                  </div>
                  <div className="record-actions">
                    <button
                      type="button"
                      onClick={() => onEditBook?.(item.id)}
                      aria-label={`Editar livro ${item.title}`}
                    >
                      Editar livro
                    </button>
                    {!completed && (
                      <button
                        type="button"
                        onClick={() =>
                          run({
                            type: 'finishBook',
                            id: item.id,
                            date: today,
                            entryId: newId(),
                          })
                        }
                        aria-label={`Concluir ${item.title}`}
                      >
                        Concluir
                      </button>
                    )}
                    <ConfirmAction
                      label="Remover"
                      ariaLabel={`Remover livro ${item.title}`}
                      className=""
                      confirmLabel="Confirmar remoção"
                      detail={removalDetail(item)}
                      onConfirm={() => run({ type: 'deleteBook', id: item.id })}
                    />
                  </div>
                </li>
              );
            })}
        </ul>
        {!records.books.some(
          (item) =>
            bookProgress(item, records.readings).completed === completed,
        ) && (
          <Empty>
            {completed
              ? 'Os livros finalizados ficarão guardados aqui.'
              : 'Cadastre um livro para começar.'}
          </Empty>
        )}
      </section>
    );
  }
  /** Registro de um toque: a quantidade com a data de hoje. */
  function quickAdd(item: Book, amount: number) {
    return !run({
      type: 'saveReading',
      value: { id: newId(), bookId: item.id, pages: amount, date: today },
    });
  }
  return (
    <div className="pillar-page" data-area="Conhecimento">
      <Summary
        values={[
          { label: 'Páginas · últimos 7 dias', value: stats.weekly },
          { label: 'Capítulos · últimos 7 dias', value: stats.weeklyChapters },
          {
            label: 'Estudo e áudio · 7 dias',
            value: formatMinutes(stats.weeklyMinutes),
          },
          { label: 'Livros concluídos', value: stats.completed },
        ]}
      />
      <div
        className="knowledge-actions"
        role="group"
        aria-label="Registrar em Conhecimento"
      >
        {records.books.length > 0 ? (
          <ActionButton
            icon="book"
            onClick={() => setForm({ type: 'reading' })}
          >
            Registrar leitura
          </ActionButton>
        ) : (
          <ActionButton icon="plus" onClick={() => setForm({ type: 'book' })}>
            Adicionar livro
          </ActionButton>
        )}
        <button
          type="button"
          className="filter-button"
          onClick={() => setForm({ type: 'session' })}
        >
          <Icon name="clock" size={16} />
          Sessão de estudo
        </button>
        {records.books.length > 0 && (
          <button
            type="button"
            className="filter-button"
            onClick={() => setForm({ type: 'book' })}
          >
            <Icon name="plus" size={16} />
            Novo livro
          </button>
        )}
      </div>
      {bookSection(false)}
      {form && (
        // Chave por formulário: trocar de “novo” para “corrigir” recomeça o
        // estado (livro escolhido, posição, duração) em vez de reaproveitá-lo.
        <FormDialog
          key={`${form.type}:${'id' in form ? (form.id ?? 'novo') : 'novo'}`}
          title={formTitle(form)}
          onClose={close}
        >
          {form.type === 'book' && (
            <BookForm
              run={run}
              onSaved={close}
              onCancel={close}
              cancelLabel="Cancelar"
            />
          )}
          {form.type === 'reading' && (
            <ReadingForm
              books={records.books}
              readings={records.readings}
              reading={reading}
              defaultBookId={form.bookId ?? inProgress[0]?.id}
              today={today}
              run={run}
              onSaved={close}
              onCancel={close}
              cancelLabel="Cancelar"
            />
          )}
          {form.type === 'session' && (
            <StudySessionForm
              session={session}
              today={today}
              run={run}
              onSaved={close}
              onCancel={close}
            />
          )}
        </FormDialog>
      )}
      <FeedbackToast toast={toast} onDismiss={dismiss} />
      {bookSection(true)}
      {booksYears.length > 0 && (
        <section
          className="panel record-section"
          aria-label="Livros lidos por ano"
        >
          <h2>Livros lidos por ano</h2>
          <BooksPerYearChart rows={booksYears} />
        </section>
      )}
      <PastReads
        pastReads={records.pastReads ?? []}
        today={today}
        run={run}
        highlight={highlight}
      />
      {/* Histórico único, recolhido; editar abre a janela de correção. */}
      <KnowledgeTimeline
        books={records.books}
        readings={records.readings}
        sessions={sessions}
        today={today}
        highlight={highlight}
        run={run}
        onEditReading={(id) => setForm({ type: 'reading', id })}
        onEditSession={(id) => setForm({ type: 'session', id })}
      />
    </div>
  );
}
