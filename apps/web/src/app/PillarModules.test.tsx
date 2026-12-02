import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { PLAYER_STORAGE_KEY } from './playerState';
import { QUICK_ACTIONS_KEY } from './quick/quickActionsPreference';

/** Modulação pela interface completa, com dados sintéticos. */
afterEach(cleanup);
function open(path: string) {
  localStorage.setItem(
    QUICK_ACTIONS_KEY,
    JSON.stringify({ version: 1, data: { introSeen: true } }),
  );
  window.history.replaceState(null, '', path);
  return render(<App />);
}
const stored = () => JSON.parse(localStorage.getItem(PLAYER_STORAGE_KEY)!).data;
const toggle = (name: string) => screen.getByRole('switch', { name });
const pillarLinks = () =>
  within(screen.getByRole('navigation', { name: 'Quatro pilares' }));

describe('Configurações › Pilares', () => {
  it('desativa um pilar: salva, apaga os atalhos e bloqueia a página até reativar', () => {
    open('/configuracoes');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Pilares' }),
    ).toBeInTheDocument();
    expect(toggle('Finanças')).toBeChecked();
    fireEvent.click(toggle('Finanças'));
    expect(toggle('Finanças')).not.toBeChecked();
    expect(stored().modules).toEqual({ disabledPillars: ['Finanças'] });
    expect(
      screen.getByText('A classe Mestre exige os quatro pilares ativos.'),
    ).toBeInTheDocument();

    // Painel inicial: cartão apagado, a ação explica o motivo.
    fireEvent.click(
      within(
        screen.getByRole('navigation', { name: 'Navegação principal' }),
      ).getByRole('button', { name: 'Início' }),
    );
    expect(
      screen.queryByRole('button', { name: 'Registrar Finanças' }),
    ).not.toBeInTheDocument();
    const card = screen.getByRole('button', {
      name: 'Finanças: pilar desativado',
    });
    expect(card.closest('article')).toHaveAttribute('data-pillar-disabled');
    fireEvent.click(card);

    // Página do pilar: aviso no lugar dos formulários.
    expect(window.location.pathname).toBe('/financas');
    expect(
      screen.getByRole('heading', { name: 'Finanças está desativado' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Adicionar receita/ }),
    ).not.toBeInTheDocument();
    expect(
      pillarLinks().getByRole('button', { name: /Finanças/ }),
    ).toHaveAttribute('data-pillar-disabled');
    expect(
      pillarLinks().getByRole('button', { name: 'Treinos' }),
    ).not.toHaveAttribute('data-pillar-disabled');

    // Reativar devolve o uso normal.
    fireEvent.click(
      screen.getByRole('button', { name: 'Ativar em Configurações' }),
    );
    expect(window.location.pathname).toBe('/configuracoes');
    fireEvent.click(toggle('Finanças'));
    expect(stored().modules).toEqual({ disabledPillars: [] });
    fireEvent.click(pillarFromSidebar());
    fireEvent.click(pillarLinks().getByRole('button', { name: 'Finanças' }));
    expect(
      screen.queryByRole('heading', { name: 'Finanças está desativado' }),
    ).not.toBeInTheDocument();
  });

  it('avisa ao tentar desativar o último pilar ativo e o mantém ligado', () => {
    open('/configuracoes');
    fireEvent.click(toggle('Finanças'));
    fireEvent.click(toggle('Descanso'));
    fireEvent.click(toggle('Conhecimento'));
    expect(toggle('Treinos')).toBeEnabled();
    // Clique ou teclado: no navegador o interruptor recebe o foco.
    toggle('Treinos').focus();
    fireEvent.click(toggle('Treinos'));
    // Aviso no lugar da troca: o último pilar continua ativo.
    const dialog = screen.getByRole('dialog', {
      name: 'Mantenha ao menos um pilar ativo',
    });
    expect(dialog).toHaveAccessibleDescription(/Treinos é o único pilar ativo/);
    expect(toggle('Treinos')).toBeChecked();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Entendi' }));
    expect(
      screen.queryByRole('dialog', {
        name: 'Mantenha ao menos um pilar ativo',
      }),
    ).not.toBeInTheDocument();
    expect(toggle('Treinos')).toHaveFocus();
    expect(stored().modules).toEqual({
      disabledPillars: ['Finanças', 'Descanso', 'Conhecimento'],
    });
  });

  it('Ações rápidas omitem pilares desativados', () => {
    open('/configuracoes');
    fireEvent.click(toggle('Descanso'));
    fireEvent.click(
      screen.getByRole('button', { name: 'Abrir ações rápidas' }),
    );
    const menu = within(screen.getByRole('dialog', { name: 'Ações rápidas' }));
    expect(
      menu.queryByRole('button', { name: /Horas dormidas/ }),
    ).not.toBeInTheDocument();
    expect(
      menu.getByRole('button', { name: /Receita ou despesa/ }),
    ).toBeInTheDocument();
  });

  it('galeria de classes apaga as classes indisponíveis', () => {
    open('/configuracoes');
    fireEvent.click(toggle('Treinos'));
    cleanup();
    open('/perfil/classes');
    expect(
      screen.getByText('Indisponível: o pilar Treinos está desativado.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Indisponível: a classe Mestre exige os quatro pilares ativos.',
      ),
    ).toBeInTheDocument();
    expect(
      screen
        .getByText('Indisponível: o pilar Treinos está desativado.')
        .closest('li'),
    ).toHaveAttribute('data-pillar-disabled');
  });
});

function pillarFromSidebar() {
  return within(
    screen.getByRole('navigation', { name: 'Navegação principal' }),
  ).getByRole('button', { name: 'Pilares' });
}
