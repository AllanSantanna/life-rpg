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

const openers = {
  'Cadastrar livro': /^(Novo livro|Adicionar livro)$/,
  'Registrar leitura': /^Registrar leitura$/,
  'Registrar sessão de estudo': /^Sessão de estudo$/,
} as const;
/**
 * Formulário de Conhecimento: os formulários abrem em janela pelos botões do
 * topo da página. Devolve o formulário já aberto ou o abre pelo botão.
 */
export function knowledgeForm(name: keyof typeof openers) {
  const open = screen.queryByRole('form', { name });
  if (open) return open;
  fireEvent.click(screen.getByRole('button', { name: openers[name] }));
  return screen.getByRole('form', { name });
}
