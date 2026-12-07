import {
  cleanup,
  render,
  screen,
  within,
  fireEvent,
} from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { StrengthRecords } from './StrengthRecords';
import { testSession, testSet } from './testFixtures';
import {
  emptyAdvancedWorkouts,
  type AdvancedWorkoutState,
  type WorkoutSession,
} from './types';

/** Recordes da Musculação com dados sintéticos; hoje é 13/11/2026. */
afterEach(cleanup);
const today = '2026-11-13';
function show(sessions: WorkoutSession[]) {
  const state: AdvancedWorkoutState = {
    ...emptyAdvancedWorkouts(),
    enabled: true,
    sessions,
  };
  return render(<StrengthRecords state={state} today={today} />);
}
const region = (name: string) => within(screen.getByRole('region', { name }));
const progression = () => [
  testSession('a', '2026-11-01', [testSet('a1', 50, 10)]),
  testSession('b', '2026-11-12', [
    testSet('b0', 30, 10, 'warmup'),
    testSet('b1', 60, 10),
  ]),
  testSession('c', '2026-11-05', [testSet('c1', 100, 6)], 'squat'),
];

describe('Recordes da Musculação', () => {
  it('Recordes abertos em cartões: destaques, um cartão por exercício e ajuda', () => {
    show(progression());
    const records = region('Recordes');
    expect(
      records.getByText('Todo o histórico · maior carga registrada.'),
    ).toBeInTheDocument();
    const card = (list: HTMLElement, text: string) =>
      within(list)
        .getAllByRole('listitem')
        .find((item) => item.textContent?.includes(text))!;
    const highlights = records.getByRole('list', { name: 'Destaques' });
    expect(within(highlights).getAllByRole('listitem')).toHaveLength(3);
    // Maior carga entre todos os exercícios (agachamento, 100 kg × 6).
    const heaviest = card(highlights, 'Maior carga');
    expect(heaviest).toHaveTextContent(
      '100 kgAgachamento livre · 6 repetições · 05/11/2026',
    );
    expect(heaviest).toHaveTextContent('Recente');
    // 100 × 6 (05/11) empata com 60 × 10 (12/11, aquecimento fora): vale a mais antiga.
    expect(card(highlights, 'Melhor sessão')).toHaveTextContent(
      '600 kgTreino A · 05/11/2026 · carga movimentada',
    );
    expect(card(highlights, 'Recordes recentes')).toHaveTextContent(
      '2 de 2exercícios com recorde nos últimos 14 dias',
    );
    // A ajuda continua ao lado do título.
    expect(
      screen.getByRole('button', { name: 'Ajuda sobre recordes' }),
    ).toBeInTheDocument();
  });

  it('Recordes por exercício: maior carga, repetições, data e treino; detalhes secundários', () => {
    show(progression());
    const exercises = within(
      region('Recordes').getByRole('region', { name: 'Por exercício' }),
    );
    const items = exercises
      .getAllByRole('listitem')
      .filter((li) => li.classList.contains('record-card'));
    expect(
      exercises.getAllByRole('heading', { level: 5 }).map((h) => h.textContent),
    ).toEqual(['Agachamento livre', 'Supino reto']);
    expect(items[1]).toHaveTextContent('Maior carga: 60 kg');
    expect(items[1]).toHaveTextContent('10 repetições · 12/11/2026 · Treino A');
    expect(items[1]).toHaveTextContent('Recente');
    fireEvent.click(within(items[1]!).getByText('Outras marcas'));
    expect(items[1]).toHaveTextContent('Maior volume em uma série600 kg·rep');
    expect(items[1]).toHaveTextContent('Mais repetições por carga');
    // Nenhuma estimativa apresentada como recorde.
    expect(screen.queryByText(/1RM|estimad/i)).toBeNull();
  });

  it('Recordes: marca antiga sem selo, exercício sem carga mostra repetições', () => {
    show([
      testSession('a', '2026-10-01', [testSet('a1', 80, 5)]),
      testSession('b', '2026-11-10', [testSet('b1', 0, 15)], 'row'),
    ]);
    const records = region('Recordes');
    const items = records
      .getAllByRole('listitem')
      .filter((li) => li.classList.contains('record-card'));
    const bench = items.find((li) => li.textContent?.includes('Supino reto'))!;
    expect(bench).not.toHaveTextContent('Recente');
    const row = items.find((li) =>
      li.querySelector('h5')?.textContent?.startsWith('Remada'),
    )!;
    expect(row).toHaveTextContent('Sem carga: 15 repetições');
    expect(row).toHaveTextContent('Sem carga · 10/11/2026');
    expect(row).toHaveTextContent('Recente');
    // O 0 kg não vira “maior carga” nem soma carga movimentada.
    const highlights = records.getByRole('list', { name: 'Destaques' });
    expect(
      within(highlights)
        .getAllByRole('listitem')
        .find((li) => li.textContent?.includes('Maior carga')),
    ).toHaveTextContent('80 kgSupino reto · 5 repetições · 01/10/2026');
    expect(highlights).toHaveTextContent('1 de 2');
  });

  it('histórico vazio orienta, sem números inventados', () => {
    show([]);
    expect(
      region('Recordes').getByText(/Seus recordes aparecerão/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Destaques' })).toBeNull();
  });
});
