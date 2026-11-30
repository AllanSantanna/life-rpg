import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../../app/App';
import {
  createInitialPlayerState,
  PLAYER_STORAGE_KEY,
  PLAYER_STORAGE_VERSION,
  type PlayerState,
} from '../../app/playerState';
import {
  budgetPanel,
  movementHistory,
  newMovementForm,
  upcomingPanel,
} from '../../test/finances';
import { selectOption } from '../../test/selectOption';
import { applyRecordCommand, isLifeRecords } from '../records/commands';
import type { SaveOutcome } from '../records/types';
import { FinancesPage } from './FinancesPage';
import {
  categoryOptions,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} from './categories';
import {
  essentialBreakdown,
  essentialClassOf,
  monthCategoryTotals,
} from './essentialExpenses';
import type { MoneyMovement } from './types';

/**
 * Classificação essencial/não essencial das despesas, categorias fixas e
 * pizza da Carteira. Dados sintéticos; a data dos testes é 13/11/2026.
 */
afterEach(cleanup);
const today = '2026-11-13';
const stored = (): PlayerState =>
  JSON.parse(localStorage.getItem(PLAYER_STORAGE_KEY)!).data;
const movement = (
  id: string,
  kind: MoneyMovement['kind'],
  amountCents: number,
  category: string,
  date: string,
  essential?: boolean,
): MoneyMovement => ({
  id,
  kind,
  description: `Registro ${id}`,
  amountCents,
  category,
  date,
  ...(essential !== undefined ? { essential } : {}),
});
function seed(records: Partial<PlayerState['records']> = {}) {
  const state = createInitialPlayerState();
  state.records = { ...state.records, ...records };
  localStorage.setItem(
    PLAYER_STORAGE_KEY,
    JSON.stringify({ version: PLAYER_STORAGE_VERSION, data: state }),
  );
  window.history.replaceState(null, '', '/financas');
  return render(<App />);
}
function fill(form: HTMLElement, label: string, value: string) {
  fireEvent.change(within(form).getByLabelText(label), { target: { value } });
}
const essential = (form: HTMLElement) =>
  within(form).getByRole('combobox', { name: 'Essencial ou não essencial' });
const category = (form: HTMLElement) =>
  within(form).getByRole('combobox', { name: 'Categoria' });
const charts = () =>
  screen.getByRole('region', { name: 'Gráficos do mês · 11/2026' });
/** Abre uma visão do painel de gráficos do mês e devolve o painel. */
function chartView(view: 'Receitas × despesas' | 'Receitas' | 'Despesas') {
  fireEvent.click(within(charts()).getByRole('button', { name: view }));
  return charts();
}
const summary = () => chartView('Despesas');
const legend = (name = 'Classificação das despesas') =>
  within(charts()).getByRole('list', { name });
const legendText = (name?: string) =>
  within(legend(name))
    .getAllByRole('button')
    .map((item) => item.textContent?.replace(/\s/g, ' '));

describe('essentialBreakdown', () => {
  const movements = [
    movement('a', 'expense', 10000, 'Transporte', '2026-11-02', true),
    movement('b', 'expense', 2500, 'Transporte', '2026-11-03', false),
    movement('c', 'expense', 4000, 'Lazer', '2026-11-04', false),
    movement('d', 'expense', 1500, 'Geral', '2026-11-05'),
    movement('e', 'income', 90000, 'Salário', '2026-11-05'),
    movement('f', 'expense', 7000, 'Saúde', '2026-10-30', true),
  ];

  it('soma as despesas do mês por classe, sem receitas nem outros meses', () => {
    expect(essentialBreakdown(movements, '2026-11')).toEqual([
      { class: 'essential', amountCents: 10000, count: 1 },
      { class: 'nonEssential', amountCents: 6500, count: 2 },
      { class: 'unclassified', amountCents: 1500, count: 1 },
    ]);
    expect(essentialBreakdown([], '2026-11').map((row) => row.count)).toEqual([
      0, 0, 0,
    ]);
  });

  it('trata a ausência do campo como não classificada', () => {
    expect(essentialClassOf({})).toBe('unclassified');
    expect(essentialClassOf({ essential: true })).toBe('essential');
    expect(essentialClassOf({ essential: false })).toBe('nonEssential');
  });
});

describe('validação da classificação', () => {
  const records = (movements: unknown[]) => ({
    ...createInitialPlayerState().records,
    movements,
  });

  it('aceita registros anteriores sem o campo e despesas classificadas', () => {
    expect(
      isLifeRecords(
        records([
          movement('a', 'expense', 100, 'Geral', today),
          movement('b', 'expense', 100, 'Geral', today, false),
          movement('c', 'income', 100, 'Geral', today),
        ]),
      ),
    ).toBe(true);
  });

  it('recusa classificação em receitas ou com valor não booleano', () => {
    expect(
      isLifeRecords(
        records([movement('a', 'income', 100, 'Geral', today, true)]),
      ),
    ).toBe(false);
    expect(
      isLifeRecords(
        records([
          {
            ...movement('a', 'expense', 100, 'Geral', today),
            essential: 'sim',
          },
        ]),
      ),
    ).toBe(false);
  });
});

describe('categoryOptions', () => {
  it('ordena por uso no tipo e completa com as fixas, sem repetir', () => {
    const movements = [
      movement('a', 'expense', 1, 'Lazer', '2026-11-01'),
      movement('b', 'expense', 1, 'Saúde', '2026-11-02'),
      movement('c', 'expense', 1, 'Saúde', '2026-11-03'),
      movement('d', 'expense', 1, 'Mercado', '2026-11-04'),
      movement('e', 'income', 1, 'Bônus', '2026-11-05'),
    ];
    const options = categoryOptions(movements, 'expense');
    expect(options.slice(0, 4)).toEqual([
      'Saúde',
      'Mercado',
      'Lazer',
      'Academia e esportes',
    ]);
    expect(options).toHaveLength(EXPENSE_CATEGORIES.length + 1);
    expect(options).not.toContain('Bônus');
    expect(categoryOptions([], 'expense', 'Antiga')[0]).toBe('Antiga');
    expect(INCOME_CATEGORIES).toEqual(
      expect.arrayContaining(['Aluguéis', 'Renda extra']),
    );
    expect(categoryOptions([], 'income')).toHaveLength(
      INCOME_CATEGORIES.length + 1,
    );
  });
});

describe('Despesas essenciais pela Carteira', () => {
  it('oferece as categorias fixas mesmo sem histórico', () => {
    seed();
    const form = newMovementForm('expense');
    fireEvent.click(category(form));
    const options = screen
      .getAllByRole('option')
      .map((option) => option.textContent);
    for (const item of EXPENSE_CATEGORIES) expect(options).toContain(item);
  });

  it('registra despesas classificadas e mostra a pizza do mês', () => {
    seed();
    expect(within(summary()).getByText(/Nenhuma despesa registrada/));
    for (const [description, value, choice] of [
      ['Ônibus para o trabalho', '30000', 'Essencial'],
      ['Corrida de aplicativo', '10000', 'Não essencial'],
    ] as const) {
      const form = newMovementForm('expense');
      fill(form, 'Descrição', description);
      fill(form, 'Valor (R$)', value);
      selectOption(category(form), 'Transporte');
      selectOption(essential(form), choice);
      fireEvent.click(
        within(form).getByRole('button', { name: 'Adicionar movimentação' }),
      );
    }
    expect(
      stored().records.movements.map(({ category, essential }) => ({
        category,
        essential,
      })),
    ).toEqual([
      { category: 'Transporte', essential: true },
      { category: 'Transporte', essential: false },
    ]);
    // Depois de usada, Transporte passa para o topo do seletor.
    const next = newMovementForm('expense');
    fireEvent.click(category(next));
    expect(screen.getAllByRole('option')[0]).toHaveTextContent('Transporte');
    fireEvent.click(category(next));
    summary();
    expect(legendText()).toEqual([
      'EssenciaisR$ 300,00 · 75%',
      'Não essenciaisR$ 100,00 · 25%',
    ]);
    expect(legendText('Categorias das despesas')).toEqual([
      'TransporteR$ 400,00 · 100%',
    ]);
    expect(
      within(charts()).getByRole('img', {
        name: 'Despesas essenciais e não essenciais',
      }),
    ).toBeInTheDocument();
    expect(within(summary()).queryByText(/sem classificação/)).toBeNull();
  });

  it('permite deixar a despesa sem classificação', () => {
    seed();
    const form = newMovementForm('expense');
    expect(essential(form)).toHaveTextContent('Não informado');
    fill(form, 'Descrição', 'Compra avulsa');
    fill(form, 'Valor (R$)', '5000');
    selectOption(essential(form), 'Essencial');
    selectOption(essential(form), 'Não informado');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar movimentação' }),
    );
    expect(stored().records.movements[0]).not.toHaveProperty('essential');
    summary();
    expect(
      within(legend()).getByRole('button', { name: /Não classificadas/ }),
    ).toBeInTheDocument();
  });

  it('não pede classificação em receitas e não a grava ao trocar o tipo', () => {
    seed();
    const form = newMovementForm('expense');
    selectOption(essential(form), 'Essencial');
    selectOption(
      within(form).getByRole('combobox', { name: 'Tipo de movimentação' }),
      'Receita',
    );
    expect(
      within(form).queryByRole('combobox', {
        name: 'Essencial ou não essencial',
      }),
    ).toBeNull();
    fill(form, 'Descrição', 'Salário');
    fill(form, 'Valor (R$)', '100000');
    selectOption(category(form), 'Salário');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar movimentação' }),
    );
    expect(stored().records.movements[0]).toMatchObject({
      kind: 'income',
      category: 'Salário',
    });
    expect(stored().records.movements[0]).not.toHaveProperty('essential');
  });

  it('classifica uma despesa anterior pela edição, preservando os demais dados', () => {
    const legacy = movement('old', 'expense', 8000, 'Mercado', '2026-11-01');
    seed({ movements: [legacy] });
    expect(within(summary()).getByText(/1 despesa sem classificação/));
    const history = movementHistory();
    fireEvent.click(within(history).getByRole('button', { name: /^Editar/ }));
    const form = screen.getByRole('form', { name: 'Editar movimentação' });
    expect(category(form)).toHaveTextContent('Mercado');
    expect(essential(form)).toHaveTextContent('Não informado');
    selectOption(essential(form), 'Essencial');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Salvar movimentação' }),
    );
    expect(stored().records.movements).toEqual([
      { ...legacy, essential: true },
    ]);
    expect(within(summary()).queryByText(/sem classificação/)).toBeNull();
  });

  it('leva a classificação da despesa recorrente para a confirmação', () => {
    seed();
    const form = newMovementForm('expense');
    fill(form, 'Descrição', 'Plano de saúde');
    fill(form, 'Valor (R$)', '40000');
    selectOption(category(form), 'Saúde');
    selectOption(essential(form), 'Essencial');
    fireEvent.click(
      within(form).getByRole('switch', { name: 'Repetir periodicamente' }),
    );
    selectOption(
      within(form).getByRole('combobox', { name: 'Frequência' }),
      'Semanal',
    );
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar movimentação' }),
    );
    expect(stored().records.finance!.recurrences).toEqual([
      expect.objectContaining({ category: 'Saúde', essential: true }),
    ]);
    const upcoming = upcomingPanel();
    fireEvent.click(
      within(upcoming).getByRole('button', {
        name: 'Confirmar pagamento de Plano de saúde, 20/11/2026',
      }),
    );
    const confirm = within(upcoming).getByRole('form', {
      name: 'Confirmar pagamento',
    });
    expect(essential(confirm)).toHaveTextContent('Essencial');
    fireEvent.click(
      within(confirm).getByRole('button', { name: 'Confirmar pagamento' }),
    );
    expect(stored().records.movements.at(-1)).toMatchObject({
      essential: true,
      recurrence: { date: '2026-11-20' },
    });
  });
});

describe('monthCategoryTotals', () => {
  it('soma por categoria do tipo e agrupa as menores em Outras', () => {
    const movements = Array.from({ length: 8 }, (_, index) =>
      movement(`m${index}`, 'expense', (index + 1) * 100, `C${index}`, today),
    );
    movements.push(movement('i', 'income', 999, 'Salário', today));
    movements.push(movement('o', 'expense', 999, 'C7', '2026-10-01'));
    expect(monthCategoryTotals(movements, 'expense', '2026-11')).toEqual([
      { category: 'C7', amountCents: 800 },
      { category: 'C6', amountCents: 700 },
      { category: 'C5', amountCents: 600 },
      { category: 'C4', amountCents: 500 },
      { category: 'C3', amountCents: 400 },
      { category: 'C2', amountCents: 300 },
      { category: 'Outras', amountCents: 300 },
    ]);
    // Até sete categorias cabem sem agrupar.
    expect(
      monthCategoryTotals(movements.slice(1), 'expense', '2026-11'),
    ).toHaveLength(7);
    expect(monthCategoryTotals(movements, 'income', '2026-11')).toEqual([
      { category: 'Salário', amountCents: 999 },
    ]);
  });
});

describe('Gráficos do mês', () => {
  it('mostra receitas × despesas, receitas e despesas por categoria', () => {
    seed({
      movements: [
        movement('s', 'income', 300000, 'Salário', '2026-11-05'),
        movement('r', 'income', 100000, 'Rendimentos', '2026-11-06'),
        movement('a', 'expense', 150000, 'Moradia', '2026-11-02', true),
        movement('b', 'expense', 50000, 'Lazer', '2026-11-03', false),
        movement('x', 'expense', 90000, 'Lazer', '2026-10-03', false),
      ],
    });
    // A visão inicial compara os totais do mês, sem detalhes.
    expect(legendText('Receitas e despesas do mês')).toEqual([
      'ReceitasR$ 4.000,00 · 66,7%',
      'DespesasR$ 2.000,00 · 33,3%',
    ]);
    chartView('Receitas');
    expect(legendText('Categorias das receitas')).toEqual([
      'SalárioR$ 3.000,00 · 75%',
      'RendimentosR$ 1.000,00 · 25%',
    ]);
    chartView('Despesas');
    expect(legendText('Categorias das despesas')).toEqual([
      'MoradiaR$ 1.500,00 · 75%',
      'LazerR$ 500,00 · 25%',
    ]);
    expect(legendText()).toEqual([
      'EssenciaisR$ 1.500,00 · 75%',
      'Não essenciaisR$ 500,00 · 25%',
    ]);
    expect(
      within(charts()).getByRole('button', { name: 'Despesas' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('informa os estados vazios de cada visão', () => {
    seed({
      movements: [movement('s', 'income', 1000, 'Salário', '2026-11-05')],
    });
    chartView('Despesas');
    expect(
      within(charts()).getByText('Nenhuma despesa registrada neste mês.'),
    ).toBeInTheDocument();
    expect(
      within(charts()).queryByRole('list', {
        name: 'Classificação das despesas',
      }),
    ).toBeNull();
    chartView('Receitas');
    expect(legendText('Categorias das receitas')).toEqual([
      'SalárioR$ 10,00 · 100%',
    ]);
  });
});

describe('Seções recolhidas da Carteira', () => {
  it('mostra só o título de Próximas movimentações e Orçamento até abrir', () => {
    seed();
    for (const name of [
      'Próximas movimentações',
      'Orçamento mensal · 11/2026',
    ]) {
      expect(screen.getByRole('button', { name })).toHaveAttribute(
        'aria-expanded',
        'false',
      );
    }
    expect(screen.queryByText(/Nenhuma recorrência cadastrada/)).toBeNull();
    expect(screen.queryByText(/Nenhum limite definido/)).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Nova recorrência' }),
    ).toBeNull();
    expect(
      within(upcomingPanel()).getByText(/Nenhuma recorrência cadastrada/),
    ).toBeInTheDocument();
    const budget = budgetPanel('11/2026');
    expect(
      within(budget).getByText(/Nenhum limite definido/),
    ).toBeInTheDocument();
    expect(
      within(budget).getByRole('button', { name: 'Definir limite' }),
    ).toBeInTheDocument();
  });
});

describe('Edição no histórico de movimentações', () => {
  const original = movement('m1', 'expense', 8000, 'Mercado', '2026-11-10');

  it('abre o formulário dentro do item e confirma a edição', async () => {
    seed({ movements: [original] });
    const history = movementHistory();
    const edit = within(history).getByRole('button', {
      name: 'Editar Registro m1',
    });
    fireEvent.click(edit);
    expect(edit).toHaveAttribute('aria-expanded', 'true');
    const item = edit.closest('li')!;
    const form = within(item).getByRole('form', {
      name: 'Editar movimentação',
    });
    // Nada abre no topo da Carteira.
    expect(
      within(
        screen.getByRole('region', { name: 'Visão geral financeira' }),
      ).queryByRole('form'),
    ).toBeNull();
    fill(form, 'Descrição', 'Mercado do mês');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Salvar movimentação' }),
    );
    expect(within(history).queryByRole('form')).toBeNull();
    const status = await within(history).findByRole('status');
    expect(status).toHaveTextContent('Movimentação atualizada com sucesso.');
    expect(status.closest('li')).toHaveTextContent('Mercado do mês');
    expect(stored().records.movements).toEqual([
      { ...original, description: 'Mercado do mês' },
    ]);
  });

  it('cancelar fecha o formulário do item sem alterar nem anunciar sucesso', () => {
    seed({ movements: [original] });
    const history = movementHistory();
    fireEvent.click(
      within(history).getByRole('button', { name: 'Editar Registro m1' }),
    );
    fireEvent.click(
      within(history).getByRole('button', { name: 'Cancelar edição' }),
    );
    expect(within(history).queryByRole('form')).toBeNull();
    expect(within(history).queryByRole('status')).toBeNull();
    expect(stored().records.movements).toEqual([original]);
  });

  it('mostra a falha de gravação no item, sem anunciar sucesso', async () => {
    function Harness({ outcome }: { outcome: SaveOutcome }) {
      const [records, setRecords] = useState({
        ...createInitialPlayerState().records,
        movements: [original],
      });
      return (
        <FinancesPage
          records={records}
          today={today}
          onCommand={(command) => {
            setRecords((previous) =>
              applyRecordCommand(previous, command, today),
            );
            return null;
          }}
          whenSaved={() => Promise.resolve(outcome)}
        />
      );
    }
    render(<Harness outcome="failed" />);
    const history = movementHistory();
    fireEvent.click(
      within(history).getByRole('button', { name: 'Editar Registro m1' }),
    );
    fireEvent.click(
      within(history).getByRole('button', { name: 'Salvar movimentação' }),
    );
    const alert = await within(history).findByRole('alert');
    expect(alert).toHaveTextContent(/A gravação não foi confirmada/);
    expect(within(history).queryByText(/atualizada com sucesso/)).toBeNull();
  });
});
