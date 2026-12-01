import { fireEvent, screen, within } from '@testing-library/react';
import { expandSection } from './disclosure';

export const KNOWLEDGE_HISTORY = 'Histórico de leitura e estudo';

/** Abre o histórico único de Conhecimento (recolhido por padrão). */
export function knowledgeHistory() {
  return expandSection(KNOWLEDGE_HISTORY);
}

/**
 * Escolhe “Editar” ou “Excluir” no menu “Ações” de um item do histórico.
 * `item` casa com o início do rótulo (“Sapiens, 45 min ouvidos”); `index`
 * escolhe entre itens iguais, na ordem exibida (mais recente primeiro).
 */
export function historyAction(
  item: string,
  action: 'Editar' | 'Excluir',
  index = 0,
) {
  const history = within(knowledgeHistory());
  const escaped = item.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  fireEvent.click(
    history.getAllByRole('button', {
      name: new RegExp(`^Ações de ${escaped}`),
    })[index]!,
  );
  fireEvent.click(
    screen.getByRole('menuitem', { name: new RegExp(`^${action} ${escaped}`) }),
  );
}
