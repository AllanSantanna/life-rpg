import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import { useAnchoredPopover } from './useAnchoredPopover';
import {
  currentTime,
  DURATION_MAX_HOURS,
  durationHours,
  formatDuration,
  formatDurationSeconds,
  hours,
  isDurationSecondsValue,
  isDurationValue,
  isTimeValue,
  maskDurationSecondsText,
  parseDurationSecondsText,
  parseDurationText,
  maskTimeText,
  minutes,
  parseTimeText,
  seconds,
} from '../dates/time';

interface Props {
  label: string;
  /** "HH:mm" ou vazio quando o horário é desconhecido. */
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  describedBy?: string;
  /**
   * `duration`: quanto tempo (até 23 h 59 min), exibido como “1 h 30 min”,
   * sem o atalho “Agora” e sem aceitar 00:00. O valor continua "HH:mm".
   */
  mode?: 'time' | 'duration';
  /** Só no modo `duration`: maior número de horas (padrão 23, até 99). */
  maxHours?: number;
  /**
   * Só no modo `duration`: acrescenta a coluna de segundos e usa o valor
   * "HH:mm:ss" (ex.: tempo de uma corrida). Na digitação, "28:30" significa
   * 28 min 30 s.
   */
  withSeconds?: boolean;
}
type Column = 'hour' | 'minute' | 'second';
const columnText: Record<
  Column,
  { title: string; list: string; unit: string }
> = {
  hour: { title: 'Hora', list: 'Horas', unit: 'horas' },
  minute: { title: 'Min', list: 'Minutos', unit: 'minutos' },
  second: { title: 'Seg', list: 'Segundos', unit: 'segundos' },
};
const pageStep = 5;
/** Altura aproximada do painel completo; abaixo disso, o campo sobe antes de abrir. */
const panelHeight = 440;

/** Textos de cada modo do seletor. */
const modeText = {
  time: {
    empty: 'Não informado',
    dialog: 'Selecionar horário',
    close: 'Fechar seletor de horário',
    typed: 'Digitar horário',
    invalid: 'Informe um horário válido no formato HH:mm (00:00 a 23:59).',
    required: 'Escolha um horário.',
  },
  duration: {
    empty: 'Selecionar duração',
    dialog: 'Selecionar duração',
    close: 'Fechar seletor de duração',
    typed: 'Digitar duração',
    invalid: 'Informe uma duração válida no formato HH:mm, como 01:30.',
    required: 'Escolha uma duração maior que zero.',
  },
} as const;

/** Textos da duração com segundos (`withSeconds`). */
const secondsText = {
  ...modeText.duration,
  invalid: 'Informe a duração como mm:ss (28:30) ou HH:mm:ss (1:05:12).',
} as const;

/**
 * Seletor de horário de 24 horas no padrão visual do CustomDatePicker. No
 * modo `duration`, o mesmo controle escolhe quanto tempo algo durou.
 */
export function CustomTimePicker({
  label,
  value,
  onChange,
  required = false,
  disabled = false,
  describedBy,
  mode = 'time',
  maxHours = DURATION_MAX_HOURS,
  withSeconds = false,
}: Props) {
  const duration = mode === 'duration';
  const precise = duration && withSeconds;
  const texts = precise ? secondsText : modeText[mode];
  // Duração aceita horas acima de 23 (ex.: audiolivros); horário, não.
  const valid = (candidate: string) =>
    precise
      ? isDurationSecondsValue(candidate, maxHours)
      : duration
        ? isDurationValue(candidate, maxHours)
        : isTimeValue(candidate);
  const order: Column[] = precise
    ? ['hour', 'minute', 'second']
    : ['hour', 'minute'];
  const zero = precise ? '00:00:00' : '00:00';
  const format = (candidate: string) =>
    precise ? formatDurationSeconds(candidate) : formatDuration(candidate);
  const hourList = duration ? durationHours(maxHours) : hours;
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const hideDialog = useCallback(() => {
    const element = dialog.current;
    if (element?.open && typeof element.close === 'function') element.close();
    else element?.removeAttribute('open');
  }, []);
  const popover = useAnchoredPopover<HTMLDialogElement>({
    panelRef: dialog,
    minimumWidth: 264,
    maximumWidth: 300,
    preferredHeight: panelHeight,
    maximumHeight: 480,
    beforeClose: hideDialog,
  });
  const initial = () =>
    valid(value)
      ? value
      : precise
        ? '00:30:00'
        : duration
          ? '00:30'
          : currentTime();
  const [draft, setDraft] = useState(initial);
  const [focusColumn, setFocusColumn] = useState<Column>('hour');
  const [text, setText] = useState(value);
  const [error, setError] = useState('');
  // showModal() foca o primeiro botão; na abertura o foco deve ir à hora.
  const focusOnOpen = useRef(false);
  const units: Record<Column, string> = {
    hour: draft.slice(0, 2),
    minute: draft.slice(3, 5),
    second: draft.slice(6, 8),
  };
  const hour = units.hour,
    minute = units.minute;
  const compose = (next: Record<Column, string>) =>
    order.map((column) => next[column]).join(':');
  const nextColumn = (column: Column) => order[order.indexOf(column) + 1];
  const previousColumn = (column: Column) => order[order.indexOf(column) - 1];
  const close = (restore = true) => popover.close(restore);
  function begin() {
    if (disabled) return;
    setDraft(initial());
    setText(value);
    setError('');
    setFocusColumn('hour');
    // Campo no meio de uma tela baixa (celular): nenhum lado comporta o painel.
    // Rola só o próprio campo para o topo, evitando um painel espremido.
    const trigger = popover.anchor.current;
    const rect = trigger?.getBoundingClientRect();
    const viewport = window.visualViewport?.height ?? window.innerHeight;
    if (
      rect &&
      rect.height > 0 &&
      Math.max(rect.top, viewport - rect.bottom) < panelHeight
    )
      trigger?.scrollIntoView?.({ block: 'start', behavior: 'auto' });
    focusOnOpen.current = true;
    popover.show();
  }
  function commit(next: string) {
    if (next && !valid(next)) {
      setError(texts.invalid);
      return;
    }
    if ((!next && required) || (duration && next === zero)) {
      setError(texts.required);
      return;
    }
    setError('');
    if (next !== value) onChange(next);
    close();
  }
  function applyText() {
    const parsed = precise
      ? parseDurationSecondsText(text, maxHours)
      : duration
        ? parseDurationText(text, maxHours)
        : parseTimeText(text);
    if (!text.trim()) commit('');
    else if (parsed === null) setError(texts.invalid);
    else commit(parsed);
  }
  const listOf = (column: Column) =>
    column === 'hour' ? hourList : column === 'minute' ? minutes : seconds;
  function pick(column: Column, unit: string) {
    setDraft(compose({ ...units, [column]: unit }));
    setError('');
  }
  function columnKey(column: Column, event: KeyboardEvent<HTMLDivElement>) {
    const list = listOf(column);
    const index = list.indexOf(units[column]);
    const last = list.length - 1;
    const target: Record<string, number> = {
      ArrowUp: Math.max(0, index - 1),
      ArrowDown: Math.min(last, index + 1),
      PageUp: Math.max(0, index - pageStep),
      PageDown: Math.min(last, index + pageStep),
      Home: 0,
      End: last,
    };
    if (event.key in target) {
      event.preventDefault();
      pick(column, list[target[event.key]!]!);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const next = nextColumn(column);
      if (next) setFocusColumn(next);
      else commit(draft);
    } else if (event.key === 'ArrowRight' && nextColumn(column)) {
      event.preventDefault();
      setFocusColumn(nextColumn(column)!);
    } else if (event.key === 'ArrowLeft' && previousColumn(column)) {
      event.preventDefault();
      setFocusColumn(previousColumn(column)!);
    }
  }
  function backdrop(event: {
    target: EventTarget;
    currentTarget: HTMLDialogElement;
    clientX: number;
    clientY: number;
  }) {
    if (event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      close();
  }
  function dialogKey(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    if (event.key === 'Tab') {
      const focusable = [
        ...(dialog.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), [role="option"][tabindex="0"]',
        ) ?? []),
      ];
      const first = focusable[0],
        last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      }
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  }
  useLayoutEffect(() => {
    if (!popover.open || !dialog.current) return;
    const element = dialog.current;
    if (!element.open) {
      if (typeof element.showModal === 'function') element.showModal();
      else element.setAttribute('open', '');
    }
    return hideDialog;
  }, [popover.open, hideDialog]);
  // Mantém a opção ativa centralizada na coluna sem rolar a página.
  useLayoutEffect(() => {
    if (!popover.open || !dialog.current) return;
    for (const option of dialog.current.querySelectorAll<HTMLElement>(
      '[role="option"][tabindex="0"]',
    )) {
      const list = option.parentElement;
      if (list)
        list.scrollTop =
          option.offsetTop - list.clientHeight / 2 + option.offsetHeight / 2;
    }
  }, [popover.open, draft]);
  useLayoutEffect(() => {
    if (!popover.open) return;
    const active = document.activeElement;
    // Depois da abertura, não rouba o foco da digitação nem do rodapé.
    if (
      !focusOnOpen.current &&
      active instanceof HTMLElement &&
      dialog.current?.contains(active) &&
      active.getAttribute('role') !== 'option'
    )
      return;
    dialog.current
      ?.querySelector<HTMLElement>(
        `[data-column="${focusColumn}"] [role="option"][tabindex="0"]`,
      )
      ?.focus({ preventScroll: true });
    focusOnOpen.current = false;
  }, [popover.open, focusColumn, draft]);
  const shown = valid(value) ? value : '';
  const columns = order.map((key) => ({ key, list: listOf(key) }));
  return (
    <span className="custom-date-picker custom-time-picker">
      <button
        ref={popover.anchor}
        type="button"
        role="combobox"
        aria-label={label}
        aria-describedby={
          [`${id}-value`, describedBy].filter(Boolean).join(' ') || undefined
        }
        aria-haspopup="dialog"
        aria-controls={popover.mounted ? `${id}-time` : undefined}
        aria-expanded={popover.open}
        aria-required={required || undefined}
        disabled={disabled}
        className="custom-select__trigger custom-date-picker__trigger"
        onClick={() => (popover.open ? close() : begin())}
        onKeyDown={(event) => {
          if (['ArrowDown', 'Enter', ' '].includes(event.key)) {
            event.preventDefault();
            begin();
          }
        }}
      >
        <Icon name="clock" size={17} className="custom-select__icon" />
        <span
          id={`${id}-value`}
          className={
            shown
              ? 'custom-time-picker__value'
              : 'custom-date-picker__placeholder'
          }
        >
          {(duration ? format(shown) : shown) || texts.empty}
        </span>
        <Icon name="chevron" size={14} className="custom-select__chevron" />
      </button>
      {popover.mounted &&
        createPortal(
          <dialog
            ref={dialog}
            id={`${id}-time`}
            aria-modal="true"
            aria-label={`${texts.dialog}: ${label}`}
            aria-hidden={!popover.open || undefined}
            inert={!popover.open}
            className="custom-calendar custom-time-picker__panel"
            data-state={popover.open ? 'open' : 'closing'}
            style={popover.position}
            onCancel={(event) => {
              event.preventDefault();
              close();
            }}
            onKeyDown={dialogKey}
            onPointerDown={backdrop}
            onClick={backdrop}
          >
            <div className="custom-calendar__heading">
              <span>
                <Icon name="clock" size={15} />
                {label}
              </span>
              <button
                type="button"
                aria-label={texts.close}
                onClick={() => close()}
              >
                <Icon name="close" size={17} />
              </button>
            </div>
            <p className="custom-time-picker__preview" aria-live="polite">
              {duration ? (
                format(draft)
              ) : (
                <>
                  {hour}
                  <span aria-hidden="true">:</span>
                  {minute}
                </>
              )}
            </p>
            <div
              className="custom-time-picker__columns"
              data-columns={order.length}
            >
              {columns.map(({ key, list }) => {
                const selected = units[key];
                const next = nextColumn(key);
                return (
                  <div
                    key={key}
                    className="custom-time-picker__column"
                    data-column={key}
                  >
                    <span aria-hidden="true">{columnText[key].title}</span>
                    <div
                      role="listbox"
                      aria-label={columnText[key].list}
                      onKeyDown={(event) => columnKey(key, event)}
                    >
                      {list.map((unit) => (
                        <div
                          role="option"
                          key={unit}
                          aria-selected={unit === selected}
                          aria-label={`${unit} ${columnText[key].unit}`}
                          tabIndex={unit === selected ? 0 : -1}
                          data-selected={unit === selected}
                          onClick={() => {
                            pick(key, unit);
                            if (next) setFocusColumn(next);
                            else commit(compose({ ...units, [key]: unit }));
                          }}
                        >
                          {unit}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="custom-calendar__manual">
              <label htmlFor={`${id}-typed`}>{texts.typed}</label>
              <div>
                <input
                  id={`${id}-typed`}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={precise ? 8 : 5}
                  placeholder={precise ? 'mm:ss' : 'HH:mm'}
                  value={text}
                  aria-invalid={!!error || undefined}
                  aria-describedby={error ? `${id}-error` : undefined}
                  onChange={(event) => {
                    setText(
                      precise
                        ? maskDurationSecondsText(event.target.value)
                        : maskTimeText(event.target.value),
                    );
                    setError('');
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      applyText();
                    }
                  }}
                />
                <button type="button" onClick={applyText}>
                  Aplicar
                </button>
              </div>
              {error && (
                <p id={`${id}-error`} role="alert">
                  {error}
                </p>
              )}
            </div>
            <div className="custom-calendar__footer">
              {!duration && (
                <button type="button" onClick={() => commit(currentTime())}>
                  Agora
                </button>
              )}
              {!required && (
                <button type="button" onClick={() => commit('')}>
                  Limpar
                </button>
              )}
              <button
                type="button"
                className="custom-time-picker__confirm"
                onClick={() => commit(draft)}
              >
                Confirmar
              </button>
            </div>
          </dialog>,
          document.body,
        )}
    </span>
  );
}
