import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createInitialPlayerState } from '../../app/playerState';
import type { LifeRecords } from '../records/types';
import { FinancesPage } from './FinancesPage';
import { FINANCE_PRIVACY_KEY } from './privacy';

/** Modo privacidade de Finanças. Dados sintéticos; hoje é 13/11/2026. */
const today = '2026-11-13';
const records: LifeRecords = {
  ...createInitialPlayerState().records,
  movements: [
    {
      id: 'r1',
      kind: 'income',
      description: 'Salário',
      amountCents: 523_400,
      category: 'Salário',
      date: '2026-11-05',
    },
    {
      id: 'd1',
      kind: 'expense',
      description: 'Cinema',
      amountCents: 4_321,
      category: 'Lazer',
      date: '2026-11-10',
      essential: false,
    },
  ],
  investments: [{ id: 'b1', name: 'Reserva em Bitcoin', category: 'Bitcoin' }],
  investmentEntries: [
    {
      id: 'e1',
      investmentId: 'b1',
      kind: 'contribution',
      amountCents: 98_765,
      date: '2026-11-01',
      quantity: 0.01234567,
    },
  ],
};
const page = () =>
  render(
    <FinancesPage records={records} today={today} onCommand={() => null} />,
  );
const toggle = () => screen.getByRole('button', { name: 'Ocultar valores' });
const text = () => document.body.textContent ?? '';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('Privacidade em Finanças', () => {
  it('oculta os valores, inclusive dos gráficos, e volta a mostrar', () => {
    page();
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(text()).toContain('5.234,00');
    expect(text()).toContain('43,21');

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    expect(text()).not.toMatch(/5\.234|43,21|5\.190,79/);
    expect(text()).toContain('R$ ••••');
    expect(text()).not.toMatch(/R\$\s?-?\d/);
    // Eixos e rótulos acessíveis dos gráficos também ficam ocultos.
    for (const element of document.querySelectorAll('[aria-label]'))
      expect(element.getAttribute('aria-label')).not.toMatch(/\d+,\d{2}/);
    for (const axis of document.querySelectorAll('.wealth-chart__axis'))
      expect(axis.textContent).not.toMatch(/R\$\s?\d/);

    fireEvent.click(screen.getByRole('tab', { name: 'Investimentos' }));
    expect(text()).toContain('Reserva em Bitcoin');
    expect(text()).not.toMatch(/R\$\s?-?\d|987,65|0[.,]01234567/);
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(text()).toContain('987,65');
  });

  it('lembra a escolha ao voltar à página', () => {
    page();
    fireEvent.click(toggle());
    cleanup();
    expect(localStorage.getItem(FINANCE_PRIVACY_KEY)).toContain('true');
    page();
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    expect(text()).not.toContain('5.234,00');
  });

  it('preferência inválida volta ao padrão: valores visíveis', () => {
    localStorage.setItem(FINANCE_PRIVACY_KEY, '{"quebrado"');
    page();
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(text()).toContain('5.234,00');
  });

  it('não altera registros ao alternar', () => {
    const snapshot = structuredClone(records);
    page();
    fireEvent.click(toggle());
    fireEvent.click(toggle());
    expect(records).toEqual(snapshot);
  });
});
