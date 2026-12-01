import type { ToastContent } from '../../shared/hooks/useToast';
import { plural } from '../../shared/lib/plural';
import type { LifeRecords, RecordCommand } from '../records/types';
import {
  bookProgress,
  bookUnitKind,
  formatMinutes,
  readingAmount,
} from './calculations';
import { studyKindLabels } from './types';

/** Confirmação de um comando do pilar, calculada antes de aplicá-lo. */
export interface KnowledgeFeedback {
  content: Omit<ToastContent, 'action'>;
  /** Item destacado na página: livro, sessão ou `ano:<AAAA>`. */
  highlight?: string;
  /** Comando que desfaz o registro (oferecido como “Desfazer”). */
  undo?: RecordCommand;
}

const quoted = (title: string) => `“${title}”`;

/**
 * Texto da confirmação visual de cada comando de Conhecimento, com os dados
 * reais (título, quantidade, progresso). `null` para comandos de outros
 * pilares. Recebe os registros **antes** do comando.
 */
export function describeKnowledgeCommand(
  command: RecordCommand,
  records: LifeRecords,
): KnowledgeFeedback | null {
  const book = (id: string) => records.books.find((item) => item.id === id);
  switch (command.type) {
    case 'saveBook': {
      const exists = !!book(command.value.id);
      return {
        content: exists
          ? {
              tone: 'success',
              title: 'Livro atualizado',
              detail: quoted(command.value.title),
            }
          : {
              tone: 'success',
              title: 'Livro adicionado',
              detail: `${quoted(command.value.title)} está em Lendo agora.`,
            },
        highlight: command.value.id,
      };
    }
    case 'saveReading': {
      const target = book(command.value.bookId);
      if (!target) return null;
      const previous = records.readings.find(
        (item) => item.id === command.value.id,
      );
      const before = bookProgress(target, records.readings).pages;
      const after = before - (previous?.pages ?? 0) + command.value.pages;
      const percent = Math.round((after / target.totalPages) * 100);
      const amount = (value: number) => readingAmount(target, value);
      // “10/300 páginas” ou, no audiolivro, “2 h 20 min de 10 h”.
      const progress =
        bookUnitKind(target) === 'minutes'
          ? `${formatMinutes(after)} de ${formatMinutes(target.totalPages)}`
          : `${after}/${amount(target.totalPages)}`;
      if (after === target.totalPages && before !== target.totalPages)
        return {
          content: {
            tone: 'celebrate',
            title: 'Livro concluído!',
            detail: `Parabéns, você terminou ${quoted(target.title)}.`,
          },
          highlight: target.id,
          ...(previous
            ? {}
            : { undo: { type: 'deleteReading', id: command.value.id } }),
        };
      return previous
        ? {
            content: {
              tone: 'success',
              title: 'Leitura corrigida',
              detail: `${quoted(target.title)} · ${progress} (${percent}%)`,
            },
            highlight: target.id,
          }
        : {
            content: {
              tone: 'success',
              title: `+${amount(command.value.pages)} em ${quoted(target.title)}`,
              detail: `${progress} · ${percent}%`,
            },
            // Sem realce da linha: a barra do livro anima o avanço.
            undo: { type: 'deleteReading', id: command.value.id },
          };
    }
    case 'deleteReading': {
      const entry = records.readings.find((item) => item.id === command.id);
      const target = entry && book(entry.bookId);
      return {
        content: {
          tone: 'success',
          title: 'Leitura excluída',
          detail: target
            ? `Progresso de ${quoted(target.title)} recalculado.`
            : 'Progresso recalculado.',
        },
        ...(target ? { highlight: target.id } : {}),
      };
    }
    case 'finishBook': {
      const target = book(command.id);
      if (!target) return null;
      return {
        content: {
          tone: 'celebrate',
          title: 'Livro concluído!',
          detail: `Parabéns, você terminou ${quoted(target.title)}.`,
        },
        highlight: target.id,
        undo: { type: 'deleteReading', id: command.entryId },
      };
    }
    case 'deleteBook': {
      const target = book(command.id);
      return {
        content: {
          tone: 'success',
          title: 'Livro removido',
          detail: target
            ? `${quoted(target.title)} e suas leituras saíram da biblioteca.`
            : undefined,
        },
      };
    }
    case 'saveStudySession': {
      const exists = (records.studySessions ?? []).some(
        (item) => item.id === command.value.id,
      );
      const detail = `${studyKindLabels[command.value.kind]}: ${command.value.subject} · ${formatMinutes(command.value.minutes)}`;
      return {
        content: {
          tone: 'success',
          title: exists ? 'Sessão atualizada' : 'Sessão registrada',
          detail,
        },
        highlight: command.value.id,
        ...(exists
          ? {}
          : { undo: { type: 'deleteStudySession', id: command.value.id } }),
      };
    }
    case 'deleteStudySession': {
      const session = (records.studySessions ?? []).find(
        (item) => item.id === command.id,
      );
      return {
        content: {
          tone: 'success',
          title: 'Sessão excluída',
          detail: session
            ? `${studyKindLabels[session.kind]}: ${session.subject}`
            : undefined,
        },
      };
    }
    case 'importPastReads': {
      const years = [
        ...new Set(command.values.map((item) => item.year)),
      ].sort();
      return {
        content: {
          tone: 'success',
          title: `${plural(command.values.length, 'livro adicionado', 'livros adicionados')} ao histórico`,
          detail:
            years.length > 1
              ? `De ${years[0]} a ${years.at(-1)}.`
              : `Lidos em ${years[0]}.`,
        },
        highlight: `ano:${years.at(-1)}`,
      };
    }
    case 'deletePastRead': {
      const item = (records.pastReads ?? []).find(
        (entry) => entry.id === command.id,
      );
      return {
        content: {
          tone: 'success',
          title: 'Livro removido do histórico',
          detail: item ? `${quoted(item.title)} · ${item.year}` : undefined,
        },
      };
    }
    default:
      return null;
  }
}

/** Consequência da remoção, exibida antes de confirmar. */
export function bookRemovalDetail(title: string, readings: number) {
  return readings
    ? `${quoted(title)} será removido com ${plural(readings, 'leitura registrada', 'leituras registradas')}. O progresso, o XP e o Radar desses dias são recalculados. Esta ação não pode ser desfeita.`
    : `${quoted(title)} será removido da biblioteca. Esta ação não pode ser desfeita.`;
}

/**
 * Confirmação pendente entre telas: a edição do livro grava, guarda o aviso e
 * volta para Conhecimento, que o exibe ao montar. Vive só na memória.
 */
let pendingFlash: KnowledgeFeedback | null = null;
export function setKnowledgeFlash(feedback: KnowledgeFeedback | null) {
  pendingFlash = feedback;
}
export function takeKnowledgeFlash() {
  const flash = pendingFlash;
  pendingFlash = null;
  return flash;
}
