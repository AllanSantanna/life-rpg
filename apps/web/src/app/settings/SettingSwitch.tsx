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
  disabled = false,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  /** Bloqueia a troca (ex.: último pilar ativo); a descrição explica o motivo. */
  disabled?: boolean;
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
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span aria-hidden="true" className="strength-switch-track" />
    </label>
  );
}
