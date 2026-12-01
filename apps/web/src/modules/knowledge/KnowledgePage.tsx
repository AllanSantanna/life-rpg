import { ConfirmAction } from '../../shared/components/ConfirmAction';
import { Disclosure } from '../../shared/components/Disclosure';
import { useCommand } from '../records/useCommand';
import { newId } from '../records/form';
import { useState } from 'react';
import type { RecordPageProps } from '../records/types';
import { Empty, Summary, RecordFeedback } from '../records/RecordUI';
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
import { ProgressBar } from '../../shared/components/ProgressBar';
import { plural } from '../../shared/lib/plural';
import { BookCover } from './BookCover';
import { PastReads } from './PastReads';
import { bookFormatLabels, studyKindLabels, type Book } from './types';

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

export function KnowledgePage({ records, today, onCommand }: RecordPageProps) {
  const [bookId, setBookId] = useState<string | null>(null);
  const [readingId, setReadingId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  /** Último registro rápido, para “Desfazer”. */
  const [last, setLast] = useState<{
    bookId: string;
    entryId: string;
    text: string;
  } | null>(null);
  const { run, message } = useCommand(onCommand);
  const sessions = records.studySessions ?? [];
  const book = records.books.find((item) => item.id === bookId);
  const reading = records.readings.find((item) => item.id === readingId);
  const session = sessions.find((item) => item.id === sessionId);
  const stats = readingStats(records.books, records.readings, today, sessions);
  const booksYears = booksPerYear(
    records.books,
    records.readings,
    records.pastReads ?? [],
  );
  const unitOf = (id: string) => {
    const found = records.books.find((item) => item.id === id);
    return found ? bookUnit(found) : (['página', 'páginas'] as const);
  };
  const saved = (clear: () => void) => () => {
    clear();
    setRevision((value) => value + 1);
  };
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
                <li key={item.id} className="book-row">
                  <BookCover url={item.coverUrl} />
                  <div>
                    <strong>{item.title}</strong>
                    {identity(item) && <p>{identity(item)}</p>}
                    <p>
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
                    </p>
                    <ProgressBar
                      label={`${audio ? 'Audição' : 'Leitura'} de ${item.title}`}
                      value={progress.pages}
                      max={item.totalPages}
                    />
                    {!completed && (
                      <p className="book-row__pace">{paceText(item)}</p>
                    )}
                    {!completed && (
                      <div
                        className="book-row__quick"
                        role="group"
                        aria-label={`Registrar hoje em ${item.title}`}
                      >
                        {quickSteps(item, progress.remaining).map((step) => (
                          <button
                            key={step}
                            type="button"
                            className="filter-button"
                            aria-label={`Registrar ${plural(step, one, many)} hoje em ${item.title}`}
                            onClick={() => quickAdd(item, step)}
                          >
                            +{step} {step === 1 ? one : many}
                          </button>
                        ))}
                      </div>
                    )}
                    {last?.bookId === item.id && (
                      <p className="book-row__last" role="status">
                        Registrado: {last.text}.{' '}
                        <button
                          type="button"
                          className="text-action"
                          onClick={() => {
                            const error = run({
                              type: 'deleteReading',
                              id: last.entryId,
                            });
                            if (!error) setLast(null);
                          }}
                        >
                          Desfazer
                        </button>
                      </p>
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
                      onClick={() => setBookId(item.id)}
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
    const entryId = newId();
    const error = run({
      type: 'saveReading',
      value: { id: entryId, bookId: item.id, pages: amount, date: today },
    });
    if (!error) {
      const [one, many] = bookUnit(item);
      setLast({
        bookId: item.id,
        entryId,
        text: `+${plural(amount, one, many)} hoje`,
      });
    }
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
      {bookSection(false)}
      <div className="record-columns">
        <BookForm
          key={`book:${bookId}:${revision}`}
          book={book}
          run={run}
          onSaved={saved(() => setBookId(null))}
          onCancel={book ? () => setBookId(null) : undefined}
        />
        {records.books.length > 0 && (
          <ReadingForm
            key={`reading:${readingId}:${revision}`}
            books={records.books}
            readings={records.readings}
            reading={reading}
            today={today}
            run={run}
            onSaved={saved(() => setReadingId(null))}
            onCancel={reading ? () => setReadingId(null) : undefined}
          />
        )}
        <StudySessionForm
          key={`session:${sessionId}:${revision}`}
          session={session}
          today={today}
          run={run}
          onSaved={saved(() => setSessionId(null))}
          onCancel={session ? () => setSessionId(null) : undefined}
        />
      </div>
      <RecordFeedback message={message} />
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
      <PastReads pastReads={records.pastReads ?? []} today={today} run={run} />
      {/* Históricos começam recolhidos; o formulário de correção fica no topo. */}
      <Disclosure title="Sessões de estudo" count={sessions.length}>
        <ul className="record-list">
          {[...sessions]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((item) => {
              const kind = studyKindLabels[item.kind];
              const summary = `${kind}: ${item.subject}, ${displayDate(item.date)}, ${formatMinutes(item.minutes)}`;
              return (
                <li key={item.id}>
                  <div>
                    <strong>{item.subject}</strong>
                    <p>
                      {kind} · {displayDate(item.date)} ·{' '}
                      {formatMinutes(item.minutes)}
                    </p>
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
                      onClick={() => setSessionId(item.id)}
                      aria-label={`Editar sessão ${summary}`}
                    >
                      Editar sessão
                    </button>
                    <ConfirmAction
                      label="Excluir sessão"
                      ariaLabel={`Excluir sessão ${summary}`}
                      className=""
                      detail={`A sessão de ${formatMinutes(item.minutes)} em ${displayDate(item.date)} será excluída; o XP e o Radar são recalculados.`}
                      onConfirm={() =>
                        run({ type: 'deleteStudySession', id: item.id })
                      }
                    />
                  </div>
                </li>
              );
            })}
        </ul>
        {!sessions.length && (
          <Empty>
            Registre aulas de idioma, cursos, podcasts e outros estudos.
          </Empty>
        )}
      </Disclosure>
      <Disclosure title="Histórico de leitura" count={records.readings.length}>
        <p className="record-hint">
          Concluir um livro registra o que falta (páginas, capítulos ou minutos)
          na data de hoje. Corrija essa entrada para ajustar ou desfazer a
          conclusão.
        </p>
        <ul className="record-list">
          {[...records.readings]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((item) => {
              const title = records.books.find(
                (book) => book.id === item.bookId,
              )?.title;
              const [one, many] = unitOf(item.bookId);
              const amount = plural(item.pages, one, many);
              return (
                <li key={item.id}>
                  <div>
                    <strong>{title}</strong>
                    <p>
                      {displayDate(item.date)} · {amount}
                    </p>
                  </div>
                  <div className="record-actions">
                    <button
                      type="button"
                      onClick={() => setReadingId(item.id)}
                      aria-label={`Editar leitura de ${title}, ${displayDate(item.date)}, ${amount}`}
                    >
                      Editar leitura
                    </button>
                    <ConfirmAction
                      label="Excluir leitura"
                      ariaLabel={`Excluir leitura de ${title}, ${displayDate(item.date)}, ${amount}`}
                      className=""
                      detail={`A leitura de ${amount} em ${displayDate(item.date)} será excluída; o progresso do livro e o XP são recalculados.`}
                      onConfirm={() =>
                        run({ type: 'deleteReading', id: item.id })
                      }
                    />
                  </div>
                </li>
              );
            })}
        </ul>
        {!records.readings.length && <Empty>Nenhuma leitura registrada.</Empty>}
      </Disclosure>
    </div>
  );
}
