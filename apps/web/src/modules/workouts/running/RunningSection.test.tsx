import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../../../app/App';
import {
  createInitialPlayerState,
  PLAYER_STORAGE_KEY,
  PLAYER_STORAGE_VERSION,
  type PlayerState,
} from '../../../app/playerState';
import { selectOption, selectTime } from '../../../test/selectOption';
import { initialModality } from './calculations';
import type { CardioSession } from './types';

// Data do relógio fixo dos testes (src/test/setup.ts).
const today = '2026-11-13';
afterEach(cleanup);
function open(state?: PlayerState) {
  if (state)
    localStorage.setItem(
      PLAYER_STORAGE_KEY,
      JSON.stringify({ version: PLAYER_STORAGE_VERSION, data: state }),
    );
  window.history.replaceState(null, '', '/treinos');
  return render(<App />);
}
const saved = (): PlayerState =>
  JSON.parse(localStorage.getItem(PLAYER_STORAGE_KEY)!).data;
const runTab = () => screen.getByRole('tab', { name: /^Corrida/ });
const runForm = () => screen.getByRole('form', { name: 'Registrar corrida' });
const run = (
  id: string,
  patch: Partial<CardioSession> = {},
): CardioSession => ({
  id,
  date: today,
  modality: 'running',
  distanceMeters: 5200,
  durationSeconds: 1710,
  ...patch,
});
function withRuns(runs: CardioSession[]) {
  const state = createInitialPlayerState();
  state.records.cardioSessions = runs;
  return state;
}

describe('Treinos: seção de Corrida', () => {
  it('separa Musculação e Corrida em abas, começando por Musculação', () => {
    open();
    const tabs = screen.getByRole('tablist', { name: 'Modalidade de treino' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((tab) => tab.textContent),
    ).toEqual(['Musculação', 'Corrida (0)']);
    expect(screen.getByRole('switch', { name: 'Modo Avançado' })).toBeVisible();
    // Registro diário e calendário valem para todas as modalidades.
    fireEvent.click(runTab());
    expect(screen.queryByRole('switch', { name: 'Modo Avançado' })).toBeNull();
    expect(screen.getByRole('form', { name: 'Treinou hoje?' })).toBeVisible();
    expect(
      screen.getByRole('region', { name: 'Calendário de treinos' }),
    ).toBeVisible();
    expect(
      screen.getByText('Registre sua primeira corrida para ver o histórico.'),
    ).toBeVisible();
  });

  it('registra uma corrida com ritmo calculado e marca o dia como treinado', () => {
    open();
    fireEvent.click(runTab());
    fireEvent.click(screen.getByRole('button', { name: 'Registrar corrida' }));
    const form = runForm();
    expect(form).toHaveTextContent(
      'Informe distância e tempo para ver o ritmo.',
    );
    // Distância inválida: o formulário recusa e explica no campo (vazia, a
    // validação nativa do campo obrigatório já impede o envio).
    fireEvent.change(within(form).getByLabelText('Distância (km)'), {
      target: { value: '5 km' },
    });
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar corrida' }),
    );
    expect(within(form).getByRole('alert')).toHaveTextContent(
      'Informe a distância em km, como 5 ou 5,2.',
    );
    fireEvent.change(within(form).getByLabelText('Distância (km)'), {
      target: { value: '5,2' },
    });
    selectTime(within(form).getByRole('combobox', { name: 'Tempo' }), '28:30');
    expect(
      within(form).getByRole('combobox', { name: 'Tempo' }),
    ).toHaveTextContent('28 min 30 s');
    expect(form).toHaveTextContent('Ritmo 5:29 /km · 10,9 km/h');
    selectOption(within(form).getByLabelText('Tipo (opcional)'), 'Longão');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar corrida' }),
    );
    expect(saved().records.cardioSessions).toEqual([
      expect.objectContaining({
        date: today,
        modality: 'running',
        distanceMeters: 5200,
        durationSeconds: 1710,
        kind: 'long',
      }),
    ]);
    expect(saved().records.workouts).toEqual([{ date: today, trained: true }]);
    expect(
      screen.queryByRole('form', { name: 'Registrar corrida' }),
    ).toBeNull();
    const history = screen.getByRole('region', {
      name: 'Histórico de corridas',
    });
    expect(history).toHaveTextContent('5,2 km · 28:30');
    expect(history).toHaveTextContent('5:29 /km · Longão');
    expect(runTab()).toHaveTextContent('Corrida (1)');
    // O calendário mostra o dia como treinado.
    expect(
      screen.getByRole('button', { name: /13\/11\/2026: treinou$/ }),
    ).toBeVisible();
  });

  it('abre direto em Corrida quando a última atividade foi uma corrida', () => {
    open(withRuns([run('r1')]));
    expect(runTab()).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('region', { name: 'Corrida' })).toHaveTextContent(
      '5,2 km',
    );
    expect(initialModality([], ['2026-11-10'])).toBe('strength');
    expect(
      initialModality([run('a', { date: '2026-11-10' })], ['2026-11-10']),
    ).toBe('strength');
    expect(
      initialModality([run('a', { date: '2026-11-11' })], ['2026-11-10']),
    ).toBe('running');
  });

  it('corrige e exclui uma corrida pelo menu de ações', () => {
    open(withRuns([run('r1', { notes: 'Parque.' })]));
    const history = () =>
      screen.getByRole('region', { name: 'Histórico de corridas' });
    const label = 'corrida de 5,2 km em 13/11/2026';
    fireEvent.click(
      within(history()).getByRole('button', { name: `Ações da ${label}` }),
    );
    fireEvent.click(screen.getByRole('menuitem', { name: `Editar ${label}` }));
    const form = screen.getByRole('form', { name: 'Corrigir corrida' });
    expect(within(form).getByLabelText('Distância (km)')).toHaveValue('5,2');
    expect(within(form).getByLabelText('Observações (opcional)')).toHaveValue(
      'Parque.',
    );
    fireEvent.change(within(form).getByLabelText('Distância (km)'), {
      target: { value: '6' },
    });
    fireEvent.click(
      within(form).getByRole('button', { name: 'Salvar corrida' }),
    );
    expect(saved().records.cardioSessions).toEqual([
      run('r1', { distanceMeters: 6000, notes: 'Parque.' }),
    ]);
    const edited = 'corrida de 6 km em 13/11/2026';
    fireEvent.click(
      within(history()).getByRole('button', { name: `Ações da ${edited}` }),
    );
    fireEvent.click(
      screen.getByRole('menuitem', { name: `Excluir ${edited}` }),
    );
    fireEvent.click(
      within(history()).getByRole('button', { name: 'Confirmar exclusão' }),
    );
    expect(saved().records.cardioSessions).toEqual([]);
    expect(
      screen.getByText('Registre sua primeira corrida para ver o histórico.'),
    ).toBeVisible();
  });
});
