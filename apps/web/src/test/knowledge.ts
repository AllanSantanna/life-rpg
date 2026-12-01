import { fireEvent, screen, within } from '@testing-library/react';
import { expandSection } from './disclosure';

export const KNOWLEDGE_LIBRARY = 'Biblioteca e histórico';
export const KNOWLEDGE_HISTORY = 'Histórico de leitura e estudo';
type KnowledgeTab = 'Linha do tempo' | 'Concluídos' | 'Anos anteriores';

/**
 * Abre “Biblioteca e histórico” (recolhida por padrão), escolhe a aba e
 * devolve o painel. O rótulo da aba traz a contagem: “Concluídos (2)”.
 */
export function knowledgeTab(name: KnowledgeTab) {
  expandSection(KNOWLEDGE_LIBRARY);
  const tab = screen.getByRole('tab', { name: new RegExp(`^${name} \\(`) });
  if (tab.getAttribute('aria-selected') !== 'true') fireEvent.click(tab);
  return screen.getByRole('tabpanel');
}

/** Linha do tempo de leituras e sessões (aba padrão da biblioteca). */
export function knowledgeHistory() {
  knowledgeTab('Linha do tempo');
  return screen.getByRole('region', { name: KNOWLEDGE_HISTORY });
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
  // Registros do mesmo livro no dia ficam recolhidos: abre todos.
  for (const toggle of history.queryAllByRole('button', {
    name: /^Ver \d+ registros de /,
  }))
    fireEvent.click(toggle);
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
