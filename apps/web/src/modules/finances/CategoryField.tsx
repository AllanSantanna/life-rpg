import { CustomSelect } from '../../shared/components/CustomSelect';
import { Field } from '../records/RecordUI';
import { categoryOptions, DEFAULT_CATEGORY } from './categories';
import type { MoneyMovement } from './types';

/**
 * Categoria de receita/despesa por seletor (`CustomSelect`): as mais usadas
 * do tipo aparecem no topo, seguidas das categorias fixas. Grava somente o
 * texto escolhido em `category`; categorias personalizadas de registros
 * anteriores continuam disponíveis porque vêm do histórico.
 */
export function CategoryField({
  movements,
  kind,
  defaultValue,
  label = 'Categoria',
}: {
  movements: readonly MoneyMovement[];
  kind: MoneyMovement['kind'];
  defaultValue?: string | undefined;
  label?: string;
}) {
  const initial = defaultValue || DEFAULT_CATEGORY;
  const options = categoryOptions(movements, kind, initial);
  return (
    <Field label={label}>
      <CustomSelect
        // Trocar o tipo recria o seletor com a lista e o valor padrão.
        key={kind}
        label={label}
        name="category"
        defaultValue={options.includes(initial) ? initial : options[0]}
        options={options.map((category) => ({
          value: category,
          label: category,
        }))}
      />
    </Field>
  );
}
