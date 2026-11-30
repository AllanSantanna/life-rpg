import { CustomSelect } from '../../shared/components/CustomSelect';
import { Field } from '../records/RecordUI';

const options = [
  { value: '', label: 'Não informado' },
  { value: '1', label: 'Essencial' },
  { value: '0', label: 'Não essencial' },
] as const;

/**
 * Classificação opcional da despesa por seletor (`CustomSelect`), com a
 * mesma aparência dos demais campos do formulário. Grava `essential` =
 * "1"/"0" no `FormData`; “Não informado” mantém a despesa “Não classificada”.
 */
export function EssentialField({
  defaultValue,
}: {
  defaultValue?: boolean | undefined;
}) {
  return (
    <Field label="Essencial ou não essencial">
      <CustomSelect<(typeof options)[number]['value']>
        label="Essencial ou não essencial"
        name="essential"
        defaultValue={
          defaultValue === undefined ? '' : defaultValue ? '1' : '0'
        }
        options={options}
      />
    </Field>
  );
}
