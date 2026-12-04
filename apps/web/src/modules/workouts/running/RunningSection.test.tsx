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
import { selectTime } from '../../../test/selectOption';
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
/** Escolhe um arquivo CSV no campo oculto da importação do Strava. */
function choose(
  input: HTMLInputElement,
  text: string,
  name = 'activities.csv',
) {
  const file = new File([text], name, { type: 'text/csv' });
  fireEvent.change(input, { target: { files: [file] } });
}
const saved = (): PlayerState =>
  JSON.parse(localStorage.getItem(PLAYER_STORAGE_KEY)!).data;
const runTab = () => screen.getByRole('tab', { name: /^Corrida/ });
const runForm = () => screen.getByRole('form', { name: 'Registrar corrida' });
/** O histórico só aparece quando a aba é escolhida. */
function history() {
  fireEvent.click(screen.getByRole('tab', { name: /^Histórico/ }));
  return screen.getByRole('tabpanel', { name: /^Histórico/ });
}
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
    // Abre em Evolução; o histórico fica fechado até a aba ser escolhida.
    expect(screen.getByRole('tab', { name: 'Evolução' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(
      screen.queryByText('Registre sua primeira corrida para ver o histórico.'),
    ).toBeNull();
    expect(history()).toHaveTextContent(
      'Registre sua primeira corrida para ver o histórico.',
    );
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
    expect(within(form).queryByLabelText('Tipo (opcional)')).toBeNull();
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar corrida' }),
    );
    expect(saved().records.cardioSessions).toEqual([
      expect.objectContaining({
        date: today,
        modality: 'running',
        distanceMeters: 5200,
        durationSeconds: 1710,
      }),
    ]);
    expect(saved().records.cardioSessions?.[0]).not.toHaveProperty('kind');
    expect(saved().records.workouts).toEqual([{ date: today, trained: true }]);
    expect(
      screen.queryByRole('form', { name: 'Registrar corrida' }),
    ).toBeNull();
    const list = history();
    expect(list).toHaveTextContent('5,2 km · 28:30');
    expect(list).toHaveTextContent('13/11/2026 · 5:29 /km');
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
    // Corrigir preserva o vínculo com o Strava e o tipo de registros antigos.
    open(
      withRuns([run('r1', { notes: 'Parque.', stravaId: '42', kind: 'long' })]),
    );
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
      run('r1', {
        distanceMeters: 6000,
        notes: 'Parque.',
        stravaId: '42',
        kind: 'long',
      }),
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
    expect(history()).toHaveTextContent(
      'Registre sua primeira corrida para ver o histórico.',
    );
  });

  it('Evolução mostra distância por semana e ritmo por corrida no período', () => {
    open(
      withRuns([
        run('a', {
          date: '2026-11-03',
          distanceMeters: 5000,
          durationSeconds: 1800,
        }),
        run('b', {
          date: '2026-11-10',
          distanceMeters: 10000,
          durationSeconds: 3300,
        }),
        run('c', {
          date: '2026-11-12',
          distanceMeters: 5000,
          durationSeconds: 1500,
        }),
        run('antiga', {
          date: '2026-09-01',
          distanceMeters: 8000,
          durationSeconds: 2400,
        }),
      ]),
    );
    const panel = screen.getByRole('tabpanel', { name: 'Evolução' });
    // Padrão: 1M (30 dias); a corrida de setembro fica fora.
    expect(panel).toHaveTextContent(
      'Últimos 30 dias, incluindo hoje: 20 km em 3 corridas · ritmo médio 5:30 /km.',
    );
    const bars = within(panel).getByRole('list', {
      name: 'Distância por semana',
    });
    // Semanas iniciadas na segunda-feira, com zero nas semanas sem corrida.
    expect(
      within(bars).getByRole('listitem', {
        name: 'Semana de 09/11/2026: 15 km, 2 corridas',
      }),
    ).toBeVisible();
    expect(
      within(bars).getByRole('listitem', {
        name: 'Semana de 02/11/2026: 5 km, 1 corrida',
      }),
    ).toBeVisible();
    expect(
      within(bars).getByRole('listitem', {
        name: 'Semana de 26/10/2026: 0 km',
      }),
    ).toBeVisible();
    fireEvent.focus(within(bars).getByRole('listitem', { name: /09\/11/ }));
    expect(within(panel).getByRole('tooltip')).toHaveTextContent('15 km');
    const pace = within(panel).getByRole('group', {
      name: /^Ritmo por corrida/,
    });
    expect(
      within(pace).getByRole('button', {
        name: '12/11/2026 · 5 km: 5:00 min/km',
      }),
    ).toBeInTheDocument();
    // 7D agrupa por dia.
    fireEvent.click(within(panel).getByRole('button', { name: 'Semanal' }));
    expect(
      within(panel).getByRole('list', { name: 'Distância por dia' }),
    ).toBeVisible();
    // Um ano inclui a corrida de setembro.
    fireEvent.click(within(panel).getByRole('button', { name: 'Anual' }));
    expect(panel).toHaveTextContent('28 km em 4 corridas');
  });

  it('Recordes mostra marcas de todo o histórico e o que ainda falta', () => {
    open(
      withRuns([
        run('a', {
          date: '2026-11-01',
          distanceMeters: 5000,
          durationSeconds: 1500,
        }),
        run('b', {
          date: '2026-11-05',
          distanceMeters: 12000,
          durationSeconds: 3960,
        }),
        run('curta', {
          date: '2026-11-06',
          distanceMeters: 500,
          durationSeconds: 100,
        }),
        // Mais de 14 dias antes de hoje: recorde sem o selo "Recente".
        run('antiga', {
          date: '2026-09-01',
          distanceMeters: 8000,
          durationSeconds: 5000,
        }),
      ]),
    );
    fireEvent.click(runTab());
    fireEvent.click(screen.getByRole('tab', { name: 'Recordes' }));
    const panel = screen.getByRole('tabpanel', { name: 'Recordes' });
    const card = (list: HTMLElement, text: string) =>
      within(list)
        .getAllByRole('listitem')
        .find((item) => item.textContent?.includes(text))!;

    const highlights = within(panel).getByRole('list', { name: 'Destaques' });
    const longest = card(highlights, 'Corrida mais longa');
    expect(longest).toHaveTextContent('12 km');
    expect(longest).toHaveTextContent('12 km em 1:06:00 · 05/11/2026');
    expect(longest).toHaveTextContent('Recente');
    // Trechos abaixo de 1 km não contam para o melhor ritmo.
    expect(card(highlights, 'Melhor ritmo')).toHaveTextContent(
      '5:00 /km5 km em 25:00 · 01/11/2026',
    );
    const total = card(highlights, 'Total acumulado');
    expect(total).toHaveTextContent('25,5 km');
    expect(total).toHaveTextContent('em 4 corridas');
    expect(total).not.toHaveTextContent('Recente');

    const marks = within(
      within(panel).getByRole('region', { name: 'Marcas por distância' }),
    ).getByRole('list');
    expect(within(marks).getAllByRole('listitem')).toHaveLength(4);
    expect(card(marks, 'Melhor ritmo em 5 km ou mais')).toHaveTextContent(
      '5:00 /km',
    );
    expect(card(marks, 'Melhor ritmo em 10 km ou mais')).toHaveTextContent(
      '5:30 /km12 km em 1:06:00 · 05/11/2026',
    );
    const half = card(marks, 'Melhor ritmo em 21,1 km (meia maratona) ou mais');
    expect(half).toHaveTextContent('A conquistar');
    expect(half).toHaveTextContent(
      'Ainda sem corrida de 21,1 km ou mais. Sua maior: 12 km.',
    );
    expect(
      within(half).getByRole('progressbar', {
        name: 'Progresso até Meia maratona: sua maior corrida tem 12 km de 21,1 km',
      }),
    ).toHaveAttribute('aria-valuenow', '12000');

    const others = within(panel).getByRole('list', { name: 'Outras marcas' });
    const time = card(others, 'Mais tempo correndo');
    expect(time).toHaveTextContent('1:23:20');
    expect(time).toHaveTextContent('8 km em 1:23:20 · 01/09/2026');
    expect(time).not.toHaveTextContent('Recente');
    // 01/11/2026 é domingo: fica na semana anterior (semanas começam na segunda).
    expect(card(others, 'Maior semana')).toHaveTextContent(
      '12,5 kmsemana de 02/11/2026',
    );
  });

  it('Importar do Strava abre uma janela com o passo a passo no “?”, sem gravar', async () => {
    open(withRuns([run('a')]));
    fireEvent.click(runTab());
    const before = localStorage.getItem(PLAYER_STORAGE_KEY);
    fireEvent.click(screen.getByRole('button', { name: 'Importar do Strava' }));
    const dialog = screen.getByRole('dialog', { name: 'Importar do Strava' });
    expect(
      within(dialog).getByRole('heading', { name: 'Importar do Strava' }),
    ).toBeInTheDocument();
    expect(dialog).toHaveTextContent('O arquivo é lido só neste navegador.');
    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Passo a passo para exportar do Strava',
      }),
    );
    const help = screen.getByRole('dialog', {
      name: 'Como exportar do Strava',
    });
    // A ajuda abre dentro da janela, não atrás dela.
    expect(dialog).toContainElement(help);
    const steps = within(help).getAllByRole('listitem');
    expect(steps).toHaveLength(5);
    expect(steps[0]).toHaveTextContent('Configurações › Minha conta');
    expect(steps[1]).toHaveTextContent('(não exclua a conta)');
    expect(steps[3]).toHaveTextContent('activities.csv');
    expect(help).toHaveTextContent('Só corridas de rua são importadas.');
    fireEvent.click(within(help).getByRole('button', { name: 'Fechar ajuda' }));

    const input = dialog.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(input).toHaveAttribute('accept', '.csv,text/csv');
    choose(input, 'nome,valor\na,1', 'outro.csv');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Este arquivo não parece ser o activities.csv do Strava. Escolha o arquivo activities.csv da pasta exportada. Nada foi gravado.',
    );
    expect(localStorage.getItem(PLAYER_STORAGE_KEY)).toBe(before);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(
      screen.queryByRole('dialog', { name: 'Importar do Strava' }),
    ).toBeNull();
  });

  it('Importar do Strava mostra a prévia e grava só as corridas de rua novas', async () => {
    open(withRuns([run('a', { date: '2026-11-01', stravaId: '100' })]));
    fireEvent.click(runTab());
    fireEvent.click(screen.getByRole('button', { name: 'Importar do Strava' }));
    const dialog = screen.getByRole('dialog', { name: 'Importar do Strava' });
    const input = dialog.querySelector<HTMLInputElement>('input[type="file"]')!;
    // Valores sintéticos, com a estrutura do cabeçalho em português.
    const header =
      'ID da atividade,Data da atividade,Nome da atividade,Tipo de atividade,Tempo decorrido,Distância,Tempo decorrido,Tempo de movimentação,Distância,Elevação mínima,Elevação máxima';
    choose(
      input,
      [
        header,
        '100,"1 de nov. de 2026, 07:00:00",Já importada,Corrida,1900,"5,20",1900,1800.0,5200.0,10.0,20.0',
        '101,"10 de nov. de 2026, 07:00:00",Rua,Corrida,1900,"5,00",1900,1800.0,5000.4,10.0,20.0',
        '102,"12 de nov. de 2026, 07:00:00",Rua,Corrida,3700,"10,00",3700,3600.0,10000.0,8.0,30.0',
        '103,"12 de nov. de 2026, 08:00:00",Academia,Treino,3600,"0,00",3600,3600.0,0.0,,',
        '104,"12 de nov. de 2026, 09:00:00",Esteira,Corrida,1200,"3,00",1200,1200.0,3000.0,0.0,0.0',
      ].join('\n'),
    );
    const preview = await within(dialog).findByRole('group', {
      name: 'Prévia da importação',
    });
    expect(preview).toHaveTextContent('activities.csv');
    expect(preview).toHaveTextContent('Corridas de rua2 novas');
    expect(preview).toHaveTextContent('Distância15 km');
    expect(preview).toHaveTextContent('Período10/11/2026 a 12/11/2026');
    expect(preview).toHaveTextContent(
      'Ficam de fora1 corrida na esteira · 1 outra atividade (Treino) · 1 já importada',
    );
    expect(saved().records.cardioSessions).toHaveLength(1);

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Importar 2 corridas' }),
    );
    expect(within(dialog).getByRole('status')).toHaveTextContent(
      '2 corridas de rua importadas. Os dias foram marcados como treinados.',
    );
    const records = saved().records;
    expect(records.cardioSessions?.slice(1)).toEqual([
      run('strava-101', {
        date: '2026-11-10',
        distanceMeters: 5000,
        durationSeconds: 1800,
        stravaId: '101',
      }),
      run('strava-102', {
        date: '2026-11-12',
        distanceMeters: 10000,
        durationSeconds: 3600,
        stravaId: '102',
      }),
    ]);
    expect(records.workouts).toEqual(
      expect.arrayContaining([
        { date: '2026-11-10', trained: true },
        { date: '2026-11-12', trained: true },
      ]),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Concluir' }));
    expect(
      screen.queryByRole('dialog', { name: 'Importar do Strava' }),
    ).toBeNull();
    expect(runTab()).toHaveAccessibleName('Corrida (3)');
  });

  it('segue as abas com ícone da Musculação avançada, com teclado', () => {
    open(withRuns([run('a')]));
    fireEvent.click(runTab());
    const tabs = screen.getByRole('tablist', {
      name: 'Acompanhamento da corrida',
    });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((tab) => tab.getAttribute('aria-label')),
    ).toEqual([
      'Evolução',
      'Recordes',
      'Mapa cardiorrespiratório',
      'Histórico (1)',
    ]);
    // Quatro abas: uma linha só também no celular.
    expect(tabs.style.getPropertyValue('--strength-tab-narrow-columns')).toBe(
      '4',
    );
    const evolution = within(tabs).getByRole('tab', { name: 'Evolução' });
    expect(evolution).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(evolution, { key: 'ArrowRight' });
    const records = within(tabs).getByRole('tab', { name: 'Recordes' });
    expect(records).toHaveAttribute('aria-selected', 'true');
    expect(records).toHaveFocus();
    fireEvent.keyDown(records, { key: 'End' });
    expect(within(tabs).getByRole('tab', { name: /^Histórico/ })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(evolution).toHaveFocus();
  });

  it('mostra o mapa cardiorrespiratório por condicionamento e recuperação', () => {
    open(
      withRuns([
        run('prova', {
          distanceMeters: 5000,
          durationSeconds: 1500,
        }),
        run('leve', { date: '2026-11-12', effort: 4 }),
      ]),
    );
    fireEvent.click(runTab());
    fireEvent.click(
      screen.getByRole('tab', { name: 'Mapa cardiorrespiratório' }),
    );
    const map = screen.getByRole('region', {
      name: 'Mapa cardiorrespiratório',
    });
    const modes = within(map).getByRole('tablist', {
      name: 'Modo do mapa cardiorrespiratório',
    });
    expect(
      within(modes).getByRole('tab', { name: 'Condicionamento' }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      within(map).getByRole('img', {
        name: 'Pulmões e vias aéreas · Condicionamento: 100%',
      }),
    ).toBeVisible();
    expect(map).toHaveTextContent(
      'VDOT atual 38,3 (corrida de 5 km em 13/11/2026).',
    );
    expect(map).toHaveTextContent('Estimativa alta');
    expect(map).toHaveTextContent(
      'Ilustração: NIAID NIH BioArt Source (bioart.niaid.nih.gov/bioart/231)',
    );
    expect(map).toHaveTextContent('Não mede capacidade pulmonar');

    fireEvent.keyDown(
      within(modes).getByRole('tab', { name: 'Condicionamento' }),
      { key: 'ArrowRight' },
    );
    const recovery = within(modes).getByRole('tab', {
      name: 'Recuperação aeróbica',
    });
    expect(recovery).toHaveAttribute('aria-selected', 'true');
    expect(recovery).toHaveFocus();
    expect(
      within(map).getByRole('img', {
        name: /^Pulmões e vias aéreas · Recuperação aeróbica: \d+%$/,
      }),
    ).toBeVisible();
    expect(map).toHaveTextContent('2 corridas nos últimos 14 dias');
    // Uma corrida não informa esforço: o cálculo assume esforço 5 e avisa.
    expect(map).toHaveTextContent(
      '1 corrida sem esforço informado: considerado esforço 5.',
    );
  });

  it('pede uma corrida de 1,5 km quando não há como estimar o condicionamento', () => {
    open(
      withRuns([run('curta', { distanceMeters: 1000, durationSeconds: 300 })]),
    );
    fireEvent.click(runTab());
    fireEvent.click(
      screen.getByRole('tab', { name: 'Mapa cardiorrespiratório' }),
    );
    const map = screen.getByRole('region', {
      name: 'Mapa cardiorrespiratório',
    });
    expect(
      within(map).getByRole('img', {
        name: 'Pulmões e vias aéreas · Condicionamento: Sem dados suficientes',
      }),
    ).toBeVisible();
    expect(map).toHaveTextContent(
      'Registre uma corrida a partir de 1,5 km para estimar o condicionamento.',
    );
  });
});
