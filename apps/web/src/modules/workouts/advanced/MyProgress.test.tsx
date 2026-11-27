import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { selectOption } from '../../../test/selectOption';
import { MyProgress } from './MyProgress';
import { testSession, testSet } from './testFixtures';
import {
  emptyAdvancedWorkouts,
  type AdvancedWorkoutState,
  type WorkoutSession,
} from './types';

/** Meu Progresso com dados sintéticos; hoje é 13/11/2026. */
afterEach(cleanup);
const today = '2026-11-13';
function show(sessions: WorkoutSession[]) {
  const state: AdvancedWorkoutState = {
    ...emptyAdvancedWorkouts(),
    enabled: true,
    sessions,
  };
  return render(<MyProgress state={state} today={today} />);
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

describe('Meu Progresso', () => {
  it('organiza Evolução, Recordes e Volume com período visível', () => {
    show(progression());
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent),
    ).toEqual(['Evolução', 'Recordes (2)?Mostrar', 'Volume de treino']);
    expect(
      screen.getByText('Evolução e volume: últimos 30 dias, incluindo hoje.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mensal' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // Termos técnicos ficam nas ajudas e nos detalhes recolhidos.
    expect(screen.queryByText(/RIR/)).toBeNull();
    // Volumes por série existem só dentro de “Outras marcas”, recolhido.
    for (const hidden of screen.queryAllByText(/kg·rep/))
      expect(hidden).not.toBeVisible();
  });

  it('Evolução: Antes × Agora com carga, repetições, datas e diferença', () => {
    show(progression());
    const evolution = region('Evolução');
    expect(
      evolution.getByRole('combobox', { name: 'Exercício' }),
    ).toHaveTextContent('Supino reto');
    const before = evolution.getByText('Antes').closest('div')!;
    const now = evolution.getByText('Agora').closest('div')!;
    expect(before).toHaveTextContent('50 kg10 repetições01/11/2026');
    expect(now).toHaveTextContent('60 kg10 repetições12/11/2026');
    const delta = evolution.getByText('+10 kg').closest('p')!;
    expect(delta).toHaveAttribute('data-tone', 'positive');
    expect(delta).toHaveTextContent('Com as mesmas repetições.');
    // Um único gráfico principal, só com pontos reais e unidade.
    expect(
      evolution.getByRole('group', {
        name: 'Maior carga por sessão: 2 pontos registrados',
      }),
    ).toBeInTheDocument();
    expect(
      evolution.getByRole('button', { name: '12/11/2026 · Treino A: 60 kg' }),
    ).toBeInTheDocument();
  });

  it('troca de exercício e período atualiza a comparação sem inventar dados', () => {
    show(progression());
    const evolution = region('Evolução');
    selectOption(
      evolution.getByRole('combobox', { name: 'Exercício' }),
      'Agachamento livre',
    );
    expect(
      evolution.getByText(
        'Continue registrando seus treinos para acompanhar sua evolução.',
      ),
    ).toBeInTheDocument();
    expect(evolution.queryByText('Antes')).toBeNull();
    expect(evolution.queryByText(/^[+−]/)).toBeNull();
    selectOption(
      evolution.getByRole('combobox', { name: 'Exercício' }),
      'Supino reto',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Semanal' }));
    // Só a sessão de 12/11 cabe nos últimos 7 dias.
    expect(
      evolution.getByText(
        'Continue registrando seus treinos para acompanhar sua evolução.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Evolução e volume: últimos 7 dias, incluindo hoje.'),
    ).toBeInTheDocument();
  });

  it('redução e repetições muito diferentes têm leitura cuidadosa', () => {
    const { unmount } = show([
      testSession('a', '2026-11-01', [testSet('a1', 60, 10)]),
      testSession('b', '2026-11-12', [testSet('b1', 55, 9)]),
    ]);
    const reduced = region('Evolução').getByText('−5 kg').closest('p')!;
    expect(reduced).toHaveAttribute('data-tone', 'negative');
    expect(reduced).toHaveTextContent('Com repetições equivalentes.');
    unmount();
    show([
      testSession('a', '2026-11-01', [testSet('a1', 50, 12)]),
      testSession('b', '2026-11-12', [testSet('b1', 70, 3)]),
    ]);
    const neutral = region('Evolução')
      .getByText('Sem comparação direta')
      .closest('p')!;
    expect(neutral).toHaveAttribute('data-tone', 'neutral');
    expect(
      region('Evolução').queryByText(/kg$/, { selector: 'p strong' }),
    ).toBeNull();
  });

  it('Recordes começam recolhidos e podem ser mostrados ou ocultados', () => {
    show(progression());
    const toggle = screen.getByRole('button', { name: 'Recordes' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const heading = toggle.closest('h3')!;
    expect(toggle).toHaveTextContent('Recordes (2)');
    expect(heading).toHaveTextContent('Mostrar');
    expect(screen.queryByText('Supino reto', { selector: 'h4' })).toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(heading).toHaveTextContent('Ocultar');
    expect(screen.getByText('Supino reto', { selector: 'h4' })).toBeVisible();
    fireEvent.click(toggle);
    expect(screen.queryByText('Supino reto', { selector: 'h4' })).toBeNull();
    // A ajuda fica fora do botão de recolher.
    expect(
      screen.getByRole('button', { name: 'Ajuda sobre recordes' }),
    ).toBeInTheDocument();
  });

  it('Recordes: maior carga, repetições, data e treino; detalhes secundários', () => {
    show(progression());
    fireEvent.click(screen.getByRole('button', { name: 'Recordes' }));
    const records = region('Recordes');
    expect(
      records.getByText('Todo o histórico · maior carga registrada.'),
    ).toBeInTheDocument();
    const items = records
      .getAllByRole('listitem')
      .filter((li) => li.classList.contains('progress-record'));
    expect(items.map((li) => li.querySelector('h4')!.textContent)).toEqual([
      'Agachamento livre',
      'Supino reto',
    ]);
    expect(items[1]).toHaveTextContent('Maior carga60 kg');
    expect(items[1]).toHaveTextContent('10 repetições12/11/2026Treino A');
    fireEvent.click(within(items[1]!).getByText('Outras marcas'));
    expect(items[1]).toHaveTextContent('Maior volume em uma série600 kg·rep');
    expect(items[1]).toHaveTextContent('Mais repetições por carga');
    // Nenhuma estimativa apresentada como recorde.
    expect(screen.queryByText(/1RM|estimad/i)).toBeNull();
  });

  it('Volume: séries válidas em destaque e carga movimentada', () => {
    show(progression());
    const volume = region('Volume de treino');
    const sets = volume
      .getByText('Séries válidas')
      .closest('.progress-metric')!;
    expect(sets).toHaveAttribute('data-primary', 'true');
    // a1, b1 e c1; aquecimento fora.
    expect(sets).toHaveTextContent('3séries válidas · Últimos 30 dias');
    const load = volume
      .getByText('Carga movimentada')
      .closest('.progress-metric')!;
    // 50×10 + 60×10 + 100×6.
    expect(load).toHaveTextContent('1.700 kg');
    fireEvent.click(volume.getByRole('button', { name: 'Detalhes do volume' }));
    fireEvent.click(
      volume.getByRole('checkbox', { name: 'Incluir aquecimento no volume' }),
    );
    expect(volume.getAllByText(/900 kg·rep/).length).toBeGreaterThan(0);
    expect(load).toHaveTextContent('1.700 kg');
  });

  it('histórico vazio mostra orientações, sem números inventados', () => {
    show([]);
    expect(
      region('Evolução').getByText(
        'Conclua um treino com séries válidas para acompanhar sua evolução.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Recordes' }));
    expect(
      region('Recordes').getByText(/Seus recordes aparecerão/),
    ).toBeInTheDocument();
    expect(
      region('Volume de treino').getByText(
        'Nenhuma sessão concluída no período.',
      ),
    ).toBeInTheDocument();
  });

  it('ajudas “?” abrem por toque ou teclado e fecham devolvendo o foco', () => {
    show(progression());
    for (const name of [
      'Ajuda sobre evolução',
      'Ajuda sobre recordes',
      'Ajuda sobre volume de treino',
      'Ajuda sobre séries válidas',
      'Ajuda sobre carga movimentada',
    ])
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    const trigger = screen.getByRole('button', {
      name: 'Ajuda sobre volume de treino',
    });
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Volume de treino' });
    expect(dialog).toHaveTextContent(
      'Maior volume não significa necessariamente maior crescimento muscular.',
    );
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
    fireEvent.click(
      screen.getByRole('button', { name: 'Ajuda sobre evolução' }),
    );
    expect(screen.getByRole('dialog', { name: 'Evolução' })).toHaveTextContent(
      'A evolução compara seus resultados no mesmo exercício ao longo do tempo.',
    );
  });
});
