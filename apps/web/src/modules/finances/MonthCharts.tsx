import { useId, useMemo, useState } from 'react';
import { HelpHeading } from '../../shared/components/ContextHelp';
import { Empty } from '../records/RecordUI';
import { monthlyBalance } from './calculations';
import {
  essentialBreakdown,
  essentialLabels,
  monthCategoryTotals,
  type EssentialClass,
} from './essentialExpenses';
import { FinanceHelp } from './FinanceHelp';
import { PieChart, type PieRow } from './PieChart';
import type { MoneyMovement } from './types';

const views = [
  { id: 'overview', label: 'Receitas × despesas' },
  { id: 'income', label: 'Receitas' },
  { id: 'expense', label: 'Despesas' },
] as const;
type View = (typeof views)[number]['id'];

/** Tons fixos (tokens `--color-chart-*`), independentes da ordem das fatias. */
const essentialTones: Record<EssentialClass, number> = {
  essential: 5,
  nonEssential: 1,
  unclassified: 6,
};

function displayMonth(month: string) {
  const [year, value] = month.split('-');
  return `${value}/${year}`;
}

/** Pizza com título próprio (h3) ou estado vazio. */
function Pie({
  title,
  legendLabel,
  rows,
  empty,
}: {
  title: string;
  legendLabel: string;
  rows: PieRow[];
  empty: string;
}) {
  const id = useId();
  const total = rows.reduce((sum, row) => sum + Math.max(0, row.value), 0);
  return (
    <div>
      <h3 id={`${id}-title`}>{title}</h3>
      {total <= 0 ? (
        <Empty>{empty}</Empty>
      ) : (
        <PieChart
          titleId={`${id}-title`}
          legendLabel={legendLabel}
          rows={rows}
        />
      )}
    </div>
  );
}

/**
 * Gráficos de pizza do mês do Período da Carteira: receitas × despesas,
 * receitas por categoria e despesas por categoria, com a divisão entre
 * essenciais e não essenciais. Mesma base de “Receitas do mês” e “Despesas do
 * mês”: recorrências não confirmadas e aportes não entram. Somente leitura.
 */
export function MonthCharts({
  movements,
  month,
}: {
  movements: readonly MoneyMovement[];
  month: string;
}) {
  const id = useId();
  const [view, setView] = useState<View>('overview');
  const totals = useMemo(
    () => monthlyBalance(movements, month),
    [movements, month],
  );
  const income = useMemo(
    () => monthCategoryTotals(movements, 'income', month),
    [movements, month],
  );
  const expense = useMemo(
    () => monthCategoryTotals(movements, 'expense', month),
    [movements, month],
  );
  const essential = useMemo(
    () => essentialBreakdown(movements, month),
    [movements, month],
  );
  const unclassified = essential.find((row) => row.class === 'unclassified')!;
  const byCategory = (rows: typeof income): PieRow[] =>
    rows.map((row, index) => ({
      key: row.category,
      label: row.category,
      value: row.amountCents,
      tone: index,
    }));
  return (
    <section
      className="panel record-section investment-charts distribution-pie"
      aria-labelledby={`${id}-title`}
    >
      <div className="investment-charts__head">
        <HelpHeading
          id={`${id}-title`}
          title={`Gráficos do mês · ${displayMonth(month)}`}
          help={<FinanceHelp topic="monthCharts" />}
        />
        <div
          className="finance-segmented"
          role="group"
          aria-label="Tipo de gráfico do mês"
        >
          {views.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`filter-button${view === item.id ? ' active' : ''}`}
              aria-pressed={view === item.id}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      {view === 'overview' ? (
        <Pie
          title="Receitas e despesas"
          legendLabel="Receitas e despesas do mês"
          empty="Nenhuma receita ou despesa registrada neste mês."
          rows={[
            {
              key: 'income',
              label: 'Receitas',
              value: totals.income,
              tone: 3,
            },
            {
              key: 'expense',
              label: 'Despesas',
              value: totals.expense,
              tone: 0,
            },
          ]}
        />
      ) : view === 'income' ? (
        <Pie
          title="Receitas por categoria"
          legendLabel="Categorias das receitas"
          empty="Nenhuma receita registrada neste mês."
          rows={byCategory(income)}
        />
      ) : (
        <>
          <Pie
            title="Despesas por categoria"
            legendLabel="Categorias das despesas"
            empty="Nenhuma despesa registrada neste mês."
            rows={byCategory(expense)}
          />
          {totals.expense > 0 && (
            <Pie
              title="Despesas essenciais e não essenciais"
              legendLabel="Classificação das despesas"
              empty=""
              rows={essential
                .filter(
                  (row) => row.class !== 'unclassified' || row.amountCents > 0,
                )
                .map((row) => ({
                  key: row.class,
                  label: essentialLabels[row.class],
                  value: row.amountCents,
                  tone: essentialTones[row.class],
                }))}
            />
          )}
          {unclassified.count > 0 && (
            <p className="record-hint">
              {unclassified.count === 1
                ? '1 despesa sem classificação.'
                : `${unclassified.count} despesas sem classificação.`}{' '}
              Edite-as no histórico de movimentações para informar se foram
              essenciais.
            </p>
          )}
        </>
      )}
    </section>
  );
}
