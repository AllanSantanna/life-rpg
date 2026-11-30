import type { MoneyMovement } from './types';

/**
 * Categorias de receitas e despesas. Não há cadastro separado: o texto gravado
 * em cada movimentação é o identificador real da categoria. O formulário
 * oferece um seletor com as categorias fixas do tipo e as já usadas no
 * histórico (inclusive personalizadas de versões anteriores), sem cache
 * persistido; nenhum registro antigo é alterado.
 */
export const DEFAULT_CATEGORY = 'Geral';

/**
 * Categorias fixas de despesa, sempre oferecidas no formulário mesmo sem
 * histórico. A classificação essencial/não essencial é escolhida em cada
 * despesa, não pela categoria.
 */
export const EXPENSE_CATEGORIES = [
  'Moradia',
  'Contas da casa',
  'Mercado',
  'Alimentação fora de casa',
  'Transporte',
  'Saúde',
  'Educação',
  'Seguros',
  'Impostos e taxas',
  'Dívidas e empréstimos',
  'Filhos',
  'Animais de estimação',
  'Cuidados pessoais',
  'Vestuário',
  'Academia e esportes',
  'Lazer',
  'Viagens',
  'Assinaturas',
  'Compras',
  'Tecnologia',
  'Presentes e doações',
] as const;

/** Categorias fixas de receita. */
export const INCOME_CATEGORIES = [
  'Salário',
  'Renda extra',
  'Trabalho autônomo',
  'Aluguéis',
  'Rendimentos',
  'Reembolsos',
  'Vendas',
  'Presentes recebidos',
] as const;

/** Categorias fixas do tipo informado, sempre com a padrão (`Geral`). */
export const fixedCategories = (kind: MoneyMovement['kind']): string[] => [
  ...(kind === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES),
  DEFAULT_CATEGORY,
];

/**
 * Opções do seletor de categoria do tipo informado: primeiro as usadas no
 * histórico desse tipo, da mais usada para a menos usada (empate: uso mais
 * recente); depois as categorias fixas ainda não usadas, em ordem
 * alfabética. `current` (edição ou pré-preenchimento) entra se faltar.
 */
export function categoryOptions(
  movements: readonly MoneyMovement[],
  kind: MoneyMovement['kind'],
  current?: string,
): string[] {
  const usage = new Map<string, { count: number; last: string }>();
  for (const item of movements) {
    if (item.kind !== kind) continue;
    const entry = usage.get(item.category) ?? { count: 0, last: '' };
    entry.count += 1;
    if (item.date > entry.last) entry.last = item.date;
    usage.set(item.category, entry);
  }
  const used = [...usage]
    .sort(
      ([a, x], [b, y]) =>
        y.count - x.count ||
        y.last.localeCompare(x.last) ||
        a.localeCompare(b, 'pt-BR'),
    )
    .map(([category]) => category);
  const rest = fixedCategories(kind)
    .filter((category) => !usage.has(category))
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const options = [...used, ...rest];
  return current && !options.includes(current)
    ? [current, ...options]
    : options;
}
