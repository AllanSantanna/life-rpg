import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Field } from '../../modules/records/RecordUI';
import { NumberStepper } from './NumberStepper';

afterEach(cleanup);

function show(props: Partial<Parameters<typeof NumberStepper>[0]> = {}) {
  render(
    <form aria-label="Teste">
      <Field label="Páginas lidas">
        <NumberStepper label="páginas lidas" name="pages" {...props} />
      </Field>
    </form>,
  );
  return screen.getByLabelText('Páginas lidas') as HTMLInputElement;
}

describe('NumberStepper', () => {
  it('é nomeado pelo Field, sem setas nativas e com teclado numérico', () => {
    const input = show({ defaultValue: 20 });
    expect(input.tagName).toBe('INPUT');
    expect(input).not.toHaveAttribute('type', 'number');
    expect(input).toHaveAttribute('inputmode', 'numeric');
    expect(input).toHaveAttribute('name', 'pages');
    expect(input).toHaveValue('20');
  });

  it('ajusta pelos botões e pelas setas, respeitando min e max', () => {
    const input = show({ min: 1, max: 12 });
    const down = screen.getByRole('button', { name: 'Diminuir páginas lidas' });
    const up = screen.getByRole('button', { name: 'Aumentar páginas lidas' });
    // Fora da ordem de Tab: o próprio campo ajusta pelo teclado.
    expect(down).toHaveAttribute('tabindex', '-1');
    expect(down).toBeDisabled();
    fireEvent.click(up);
    expect(input).toHaveValue('1');
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(input).toHaveValue('2');
    fireEvent.keyDown(input, { key: 'PageUp' });
    expect(input).toHaveValue('12');
    expect(up).toBeDisabled();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.click(down);
    expect(input).toHaveValue('10');
  });

  it('aceita só dígitos e recusa valores fora do intervalo', () => {
    const onChange = vi.fn();
    const input = show({ value: '', onChange, max: 50 });
    fireEvent.change(input, { target: { value: '3a,5' } });
    expect(onChange).toHaveBeenLastCalledWith('35');
    cleanup();
    const outside = show({ defaultValue: 0 });
    expect(outside.validity.valid).toBe(false);
    expect(outside.validationMessage).toBe(
      'Informe um número de 1 a 1.000.000.',
    );
    fireEvent.change(outside, { target: { value: '7' } });
    expect(outside.validity.valid).toBe(true);
  });
});
