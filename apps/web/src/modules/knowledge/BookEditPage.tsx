import { useRef, useState } from 'react';
import { FeedbackToast } from '../../shared/components/FeedbackToast';
import { useToast } from '../../shared/hooks/useToast';
import { Icon } from '../../shared/components/Icon';
import { ProgressBar } from '../../shared/components/ProgressBar';
import { plural } from '../../shared/lib/plural';
import { Empty } from '../records/RecordUI';
import type { RecordCommand, RecordPageProps } from '../records/types';
import { saveErrorMessages } from '../records/useConfirmedCommand';
import { BookCover } from './BookCover';
import { bookProgress, bookUnit } from './calculations';
import {
  bookRemovalDetail,
  describeKnowledgeCommand,
  setKnowledgeFlash,
  type KnowledgeFeedback,
} from './feedback';
import { BookForm } from './KnowledgeForms';
import { ConfirmAction } from '../../shared/components/ConfirmAction';

/**
 * Editar livro (`/conhecimento/livro/<id>`): tela própria, separada do
 * cadastro. Mostra capa e progresso atuais e o formulário completo. Ao
 * salvar, espera a gravação confirmada e volta para Conhecimento, que exibe
 * “Livro atualizado” e destaca o livro. Leituras não mudam aqui.
 */
export function BookEditPage({
  records,
  onCommand,
  whenSaved,
  bookId,
  onBack,
}: RecordPageProps & { bookId: string | null; onBack: () => void }) {
  const book = records.books.find((item) => item.id === bookId);
  const pending = useRef<KnowledgeFeedback | null>(null);
  const [saving, setSaving] = useState(false);
  /** Removido nesta tela: aguarda a gravação antes de voltar. */
  const [removed, setRemoved] = useState(false);
  const { toast, show, dismiss } = useToast();
  function run(command: RecordCommand) {
    const feedback = describeKnowledgeCommand(command, records);
    const error = onCommand(command);
    if (!error) pending.current = feedback;
    return error;
  }
  async function finish() {
    setSaving(true);
    const outcome = whenSaved ? await whenSaved() : 'saved';
    setSaving(false);
    if (outcome !== 'saved') {
      show({
        tone: 'error',
        title: 'Alteração não salva',
        detail: saveErrorMessages[outcome],
      });
      return;
    }
    setKnowledgeFlash(pending.current);
    onBack();
  }
  const back = (
    <button
      type="button"
      className="text-action profile-edit-back"
      onClick={onBack}
    >
      <Icon name="back" size={18} />
      Voltar a Conhecimento
    </button>
  );
  if (!book && removed)
    return (
      <div className="profile-edit-page book-edit-page" aria-busy="true">
        <p className="record-hint" role="status">
          Removendo…
        </p>
      </div>
    );
  if (!book)
    return (
      <div className="profile-edit-page book-edit-page">
        {back}
        <section className="panel record-section">
          <h2>Livro não encontrado</h2>
          <Empty>
            Este livro não existe mais ou foi excluído. Volte para a página
            Conhecimento.
          </Empty>
        </section>
      </div>
    );
  const progress = bookProgress(book, records.readings);
  const [one, many] = bookUnit(book);
  return (
    <div className="profile-edit-page book-edit-page" aria-busy={saving}>
      {back}
      <section
        className="panel record-section book-edit-summary"
        aria-label="Situação do livro"
      >
        <BookCover url={book.coverUrl} size="shelf" />
        <div>
          <strong>{book.title}</strong>
          <p>
            {plural(
              book.totalPages,
              one,
              many,
              `${progress.pages} / ${book.totalPages}`,
            )}{' '}
            · {progress.percent}%{progress.completed ? ' · concluído' : ''}
          </p>
          <ProgressBar
            label={`Progresso de ${book.title}`}
            value={progress.pages}
            max={book.totalPages}
          />
          <p className="record-hint">
            As leituras registradas continuam iguais; corrija-as no Histórico de
            leitura.
          </p>
        </div>
      </section>
      <BookForm
        book={book}
        run={run}
        onSaved={() => void finish()}
        onCancel={onBack}
        cancelLabel="Cancelar"
        coverSearch
      />
      <section
        className="panel record-section book-edit-danger"
        aria-label="Remover livro"
      >
        <h2>Remover livro</h2>
        <p className="record-hint">
          Tira o livro da biblioteca junto com as leituras dele.
        </p>
        <ConfirmAction
          label="Remover livro"
          ariaLabel={`Remover livro ${book.title}`}
          confirmLabel="Confirmar remoção"
          detail={bookRemovalDetail(
            book.title,
            records.readings.filter((entry) => entry.bookId === book.id).length,
          )}
          onConfirm={() => {
            if (!run({ type: 'deleteBook', id: book.id })) {
              setRemoved(true);
              void finish();
            }
          }}
        />
      </section>
      <FeedbackToast toast={toast} onDismiss={dismiss} />
    </div>
  );
}
