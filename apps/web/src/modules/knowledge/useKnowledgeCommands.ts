import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../../shared/hooks/useToast';
import { saveErrorMessages } from '../records/useConfirmedCommand';
import type {
  LifeRecords,
  RecordCommand,
  RecordPageProps,
} from '../records/types';
import {
  describeKnowledgeCommand,
  takeKnowledgeFlash,
  type KnowledgeFeedback,
} from './feedback';

/** Tempo do destaque visual no item alterado. */
export const HIGHLIGHT_MS = 2400;

/**
 * Comandos de Conhecimento com confirmação visual. Aplica o comando (erros
 * voltam na hora para o formulário), espera a gravação (`whenSaved`) e só
 * então mostra o aviso com os dados reais, destaca o item alterado e, quando
 * houver, oferece “Desfazer”. Falha de gravação vira aviso de erro.
 * Um aviso pendente de outra tela (edição do livro) aparece ao montar.
 */
export function useKnowledgeCommands({
  records,
  onCommand,
  whenSaved,
}: Pick<RecordPageProps, 'onCommand' | 'whenSaved'> & {
  records: LifeRecords;
}) {
  const [flash] = useState(takeKnowledgeFlash);
  const { toast, show, dismiss } = useToast(flash?.content ?? null);
  const [highlight, setHighlight] = useState<string | null>(
    flash?.highlight ?? null,
  );
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!highlight) return;
    const timer = window.setTimeout(() => setHighlight(null), HIGHLIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [highlight]);

  const confirm = useCallback(
    async (feedback: KnowledgeFeedback, undo?: () => void) => {
      const outcome = whenSaved ? await whenSaved() : 'saved';
      if (!mounted.current) return;
      if (outcome !== 'saved') {
        show({
          tone: 'error',
          title: 'Alteração não salva',
          detail: saveErrorMessages[outcome],
        });
        return;
      }
      show({
        ...feedback.content,
        ...(undo ? { action: { label: 'Desfazer', onClick: undo } } : {}),
      });
      if (feedback.highlight) setHighlight(feedback.highlight);
    },
    [whenSaved, show],
  );

  const run = useCallback(
    (command: RecordCommand): string | null => {
      const feedback = describeKnowledgeCommand(command, records);
      const error = onCommand(command);
      if (error) {
        // Botões de lista (sem formulário) também mostram a recusa.
        show({
          tone: 'error',
          title: 'Não foi possível salvar',
          detail: error,
        });
        return error;
      }
      if (feedback) {
        const undoCommand = feedback.undo;
        void confirm(
          feedback,
          undoCommand
            ? () => {
                const failure = onCommand(undoCommand);
                if (failure)
                  show({
                    tone: 'error',
                    title: 'Não foi possível desfazer',
                    detail: failure,
                  });
                else
                  void confirm({
                    content: { tone: 'success', title: 'Registro desfeito' },
                    ...(feedback.highlight
                      ? { highlight: feedback.highlight }
                      : {}),
                  });
              }
            : undefined,
        );
      }
      return null;
    },
    [records, onCommand, show, confirm],
  );
  return { run, toast, dismiss, highlight };
}
