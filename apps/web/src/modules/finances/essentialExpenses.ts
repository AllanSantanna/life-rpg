import type { MoneyMovement } from './types';

/** Classificação lida do formulário (`essential` = "1"/"0"); vazio é ausente. */
export function essentialFromForm(data: FormData): boolean | undefined {
  const value = data.get('essential');
  return value === '1' ? true : value === '0' ? false : undefined;
}

/** Classe de uma despesa no resumo; ausência de classificação é explícita. */
export type EssentialClass = 'essential' | 'nonEssential' | 'unclassified';

export const essentialClasses: readonly EssentialClass[] = [
  'essential',
  'nonEssential',
  'unclassified',
];

export const essentialLabels: Record<EssentialClass, string> = {
  essential: 'Essenciais',
  nonEssential: 'Não essenciais',
  unclassified: 'Não classificadas',
};

export const essentialClassOf = (
  movement: Pick<MoneyMovement, 'essential'>,
): EssentialClass =>
  movement.essential === undefined
    ? 'unclassified'
    : movement.essential
      ? 'essential'
      : 'nonEssential';

export interface EssentialRow {
  class: EssentialClass;
  amountCents: number;
  count: number;
}

/**
 * Despesas do mês (`AAAA-MM`) por classe, na ordem fixa de
 * `essentialClasses`. Mesma base de “Despesas do mês” (`monthlyBalance`):
 * movimentações de despesa com data no mês; receitas, aportes e recorrências
 * não confirmadas não entram. Somente leitura, em centavos inteiros.
 */
export function essentialBreakdown(
  movements: readonly MoneyMovement[],
  month: string,
): EssentialRow[] {
  const rows = essentialClasses.map((key) => ({
    class: key,
    amountCents: 0,
    count: 0,
  }));
  for (const item of movements) {
    if (item.kind !== 'expense' || !item.date.startsWith(`${month}-`)) continue;
    const row = rows[essentialClasses.indexOf(essentialClassOf(item))]!;
    row.amountCents += item.amountCents;
    row.count += 1;
  }
  return rows;
}

/** Rótulo do agrupamento das categorias menores nas pizzas por categoria. */
export const OTHER_CATEGORIES = 'Outras';

/**
 * Soma do mês por categoria no tipo informado, da maior para a menor (empate:
 * ordem alfabética). Acima de `limit` categorias, as menores são somadas em
 * “Outras”, para caber nos sete tons da paleta de gráficos. Centavos inteiros.
 */
export function monthCategoryTotals(
  movements: readonly MoneyMovement[],
  kind: MoneyMovement['kind'],
  month: string,
  limit = 6,
): { category: string; amountCents: number }[] {
  const totals = new Map<string, number>();
  for (const item of movements)
    if (item.kind === kind && item.date.startsWith(`${month}-`))
      totals.set(
        item.category,
        (totals.get(item.category) ?? 0) + item.amountCents,
      );
  const rows = [...totals]
    .map(([category, amountCents]) => ({ category, amountCents }))
    .filter((row) => row.amountCents > 0)
    .sort(
      (a, b) =>
        b.amountCents - a.amountCents ||
        a.category.localeCompare(b.category, 'pt-BR'),
    );
  if (rows.length <= limit + 1) return rows;
  const rest = rows.slice(limit);
  return [
    ...rows.slice(0, limit),
    {
      category: OTHER_CATEGORIES,
      amountCents: rest.reduce((sum, row) => sum + row.amountCents, 0),
    },
  ];
}
