import { useId } from 'react';

/**
 * Linha de preferência com o interruptor oficial (`.strength-switch`): o
 * rótulo inteiro alterna o checkbox nativo uma única vez; `role="switch"`
 * anuncia ativado/desativado e o indicador muda de posição, não só de cor.
 */
export function SettingSwitch({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const hint = useId();
  return (
    <label className="strength-switch settings-switch">
      <span>
        <strong>{label}</strong>
        <small id={hint}>{description}</small>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        aria-describedby={hint}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span aria-hidden="true" className="strength-switch-track" />
    </label>
  );
}
