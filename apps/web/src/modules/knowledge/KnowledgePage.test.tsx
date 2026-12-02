import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';
import {
  createInitialPlayerState,
  PLAYER_STORAGE_KEY,
} from '../../app/playerState';
import { emptyRecords } from '../records/types';
import { selectOption, selectTime } from '../../test/selectOption';
import {
  knowledgeForm,
  historyAction,
  knowledgeHistory,
  knowledgeTab,
} from '../../test/knowledge';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function open() {
  window.history.replaceState(null, '', '/conhecimento');
  return render(<App />);
}
function stored() {
  return JSON.parse(localStorage.getItem(PLAYER_STORAGE_KEY)!).data;
}
function type(form: HTMLElement, label: string, value: string) {
  fireEvent.change(within(form).getByLabelText(label), { target: { value } });
}

describe('Conhecimento: sessões, metadados e audiolivros', () => {
  it('registra, corrige e exclui uma sessão de estudo', () => {
    open();
    let form = knowledgeForm('Registrar sessão de estudo');
    selectOption(within(form).getByLabelText('Tipo de estudo'), 'Curso');
    type(form, 'Assunto', 'Python');
    // Sem duração: o formulário recusa e explica.
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar sessão' }),
    );
    expect(within(form).getByRole('alert')).toHaveTextContent(
      'Escolha a duração da sessão.',
    );
    // Seletor oficial no modo duração: colunas de horas e minutos.
    fireEvent.click(within(form).getByLabelText('Duração da sessão'));
    const panel = screen.getByRole('dialog', {
      name: 'Selecionar duração: Duração da sessão',
    });
    expect(within(panel).queryByRole('button', { name: 'Agora' })).toBeNull();
    fireEvent.click(within(panel).getByRole('option', { name: '00 horas' }));
    fireEvent.click(within(panel).getByRole('option', { name: '50 minutos' }));
    expect(within(form).getByLabelText('Duração da sessão')).toHaveTextContent(
      '50 min',
    );
    type(form, 'Anotações e aprendizados (opcional)', 'Funções.');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar sessão' }),
    );
    expect(stored().records.studySessions).toEqual([
      expect.objectContaining({
        kind: 'course',
        subject: 'Python',
        minutes: 50,
        notes: 'Funções.',
      }),
    ]);
    // Biblioteca e histórico começa recolhida; a aba mostra a contagem.
    const toggle = screen.getByRole('button', {
      name: 'Biblioteca e histórico',
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Python')).toBeNull();
    const list = within(knowledgeHistory());
    expect(
      screen.getByRole('tab', { name: 'Linha do tempo (1)' }),
    ).toHaveAttribute('aria-selected', 'true');
    // Agrupado por dia, com o total do dia no cabeçalho.
    expect(
      list.getByRole('heading', { level: 3, name: 'Hoje 50 min' }),
    ).toBeInTheDocument();
    expect(list.getByText('Python')).toBeInTheDocument();
    expect(list.getByText('Curso · 50 min')).toBeInTheDocument();
    historyAction('Curso: Python', 'Editar');
    form = screen.getByRole('form', { name: 'Corrigir sessão de estudo' });
    expect(within(form).getByLabelText('Duração da sessão')).toHaveTextContent(
      '50 min',
    );
    // Duração zero é recusada no próprio seletor.
    selectTime(within(form).getByLabelText('Duração da sessão'), '00:00');
    expect(
      screen.getByRole('dialog', {
        name: 'Selecionar duração: Duração da sessão',
      }),
    ).toHaveTextContent('Escolha uma duração maior que zero.');
    fireEvent.click(
      screen.getByRole('button', { name: 'Fechar seletor de duração' }),
    );
    expect(stored().records.studySessions[0].minutes).toBe(50);
    selectTime(within(form).getByLabelText('Duração da sessão'), '01:30');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Salvar sessão' }),
    );
    expect(stored().records.studySessions[0].minutes).toBe(90);
    expect(list.getByText('Curso · 1 h 30 min')).toBeInTheDocument();
    // Excluir pelo menu abre a confirmação oficial na própria linha.
    historyAction('Curso: Python', 'Excluir');
    expect(
      list.getByText(/A sessão de 1 h 30 min será excluída/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar exclusão' }));
    expect(stored().records.studySessions).toEqual([]);
  });

  it('sugere livros ao digitar o título e preenche autor, páginas e capa, sem salvar antes de confirmar', async () => {
    const fetcher = vi.fn((url: string) =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve(
            url.includes('googleapis')
              ? {
                  items: [
                    {
                      id: 'g1',
                      volumeInfo: {
                        title: 'Dom Casmurro',
                        authors: ['Machado de Assis'],
                        pageCount: 256,
                        imageLinks: {
                          thumbnail: 'http://books.google.com/capa?id=g1',
                        },
                      },
                    },
                  ],
                }
              : {},
          ),
      } as Response),
    );
    vi.stubGlobal('fetch', fetcher);
    open();
    const form = knowledgeForm('Cadastrar livro');
    const title = within(form).getByRole('combobox', {
      name: 'Título do livro',
    });
    fireEvent.change(title, { target: { value: 'dom casmurro' } });
    // Sugestões aparecem após a pausa na digitação; setas e Enter escolhem
    // a sugestão sem enviar o formulário do livro.
    await within(form).findByRole('option', { name: /Dom Casmurro/ });
    expect(title).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(title, { key: 'ArrowDown' });
    expect(title).toHaveAttribute(
      'aria-activedescendant',
      within(form).getByRole('option').id,
    );
    fireEvent.keyDown(title, { key: 'Enter' });
    expect(title).toHaveAttribute('aria-expanded', 'false');
    expect(localStorage.getItem(PLAYER_STORAGE_KEY)).toBeNull();
    expect(within(form).getByLabelText('Título do livro')).toHaveValue(
      'Dom Casmurro',
    );
    expect(within(form).getByLabelText('Autor (opcional)')).toHaveValue(
      'Machado de Assis',
    );
    expect(within(form).getByLabelText('Total de páginas')).toHaveValue('256');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar livro' }),
    );
    expect(stored().records.books).toEqual([
      expect.objectContaining({
        title: 'Dom Casmurro',
        author: 'Machado de Assis',
        totalPages: 256,
        coverUrl: 'https://books.google.com/capa?id=g1',
      }),
    ]);
    const row = within(screen.getByRole('region', { name: 'Lendo agora' }));
    expect(row.getByText('Machado de Assis')).toBeInTheDocument();
    expect(
      row.getByText('Sem registros nos últimos 14 dias.'),
    ).toBeInTheDocument();
  });

  it('informa quando a busca falha nas duas fontes', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    );
    open();
    const form = knowledgeForm('Cadastrar livro');
    fireEvent.change(
      within(form).getByRole('combobox', { name: 'Título do livro' }),
      { target: { value: 'qualquer' } },
    );
    await waitFor(() =>
      expect(form).toHaveTextContent('Sugestões indisponíveis agora'),
    );
    // O título digitado continua valendo para salvar manualmente.
    type(form, 'Total de páginas', '120');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar livro' }),
    );
    expect(stored().records.books[0]).toMatchObject({
      title: 'qualquer',
      totalPages: 120,
    });
  });

  it('audiolivro registra minutos e mostra ritmo e previsão', () => {
    open();
    let form = knowledgeForm('Cadastrar livro');
    type(form, 'Título do livro', 'Sapiens');
    selectOption(within(form).getByLabelText('Formato'), 'Audiolivro');
    // Sem duração: o formulário pede o tempo em vez de um número genérico.
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar livro' }),
    );
    expect(within(form).getByRole('alert')).toHaveTextContent(
      'Escolha a duração total do audiolivro.',
    );
    // Seletor oficial de duração, aceitando mais de 24 horas.
    selectTime(
      within(form).getByLabelText('Duração total do audiolivro'),
      '30:15',
    );
    expect(
      within(form).getByLabelText('Duração total do audiolivro'),
    ).toHaveTextContent('30 h 15 min');
    selectTime(
      within(form).getByLabelText('Duração total do audiolivro'),
      '10:00',
    );
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar livro' }),
    );
    expect(stored().records.books[0]).toMatchObject({
      format: 'audio',
      totalPages: 600,
    });
    form = knowledgeForm('Registrar leitura');
    // A pessoa informa onde parou; o app calcula quanto ouviu.
    expect(form).toHaveTextContent('Você estava em 0 min de 10 h.');
    selectTime(within(form).getByLabelText('Parei em'), '02:20');
    expect(form).toHaveTextContent(
      'Nesta sessão: 2 h 20 min ouvidos (de 0 min até 2 h 20 min).',
    );
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar leitura' }),
    );
    expect(stored().records.readings).toEqual([
      expect.objectContaining({ pages: 140 }),
    ]);
    const row = within(screen.getByRole('region', { name: 'Lendo agora' }));
    expect(row.getByText(/2 h 20 min \/ 10 h/)).toBeInTheDocument();
    expect(
      row.getByText(/Ritmo: 10 minutos\/dia · previsão de término/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Audição de Sapiens' }),
    ).toHaveAttribute('aria-valuenow', '140');
    // Minutos não aparecem como páginas no resumo do pilar.
    expect(
      screen.getByText('Páginas · últimos 7 dias').nextSibling,
    ).toHaveTextContent('0');
    expect(
      screen.getByText('Estudo e áudio · 7 dias').nextSibling,
    ).toHaveTextContent('2 h 20 min');
    // Segunda sessão: posição antes da atual e além do fim são recusadas.
    form = knowledgeForm('Registrar leitura');
    expect(form).toHaveTextContent('Você estava em 2 h 20 min de 10 h.');
    selectTime(within(form).getByLabelText('Parei em'), '01:00');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar leitura' }),
    );
    expect(within(form).getByRole('alert')).toHaveTextContent(
      'Escolha uma posição depois de 2 h 20 min, onde você já estava.',
    );
    selectTime(within(form).getByLabelText('Parei em'), '10:30');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar leitura' }),
    );
    expect(within(form).getByRole('alert')).toHaveTextContent(
      'A posição passa do fim do audiolivro (10 h).',
    );
    selectTime(within(form).getByLabelText('Parei em'), '03:05');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar leitura' }),
    );
    expect(
      stored().records.readings.map((entry: { pages: number }) => entry.pages),
    ).toEqual([140, 45]);
    // No histórico de leitura, o audiolivro aparece em tempo e onde parou.
    const history = within(knowledgeHistory());
    expect(
      history.getByRole('heading', { level: 3, name: 'Hoje 3 h 5 min' }),
    ).toBeInTheDocument();
    // Filtro: só audiolivros continuam visíveis; Sessões fica vazio.
    fireEvent.click(history.getByRole('button', { name: 'Sessões' }));
    expect(
      history.getByText('Nada registrado neste filtro.'),
    ).toBeInTheDocument();
    fireEvent.click(history.getByRole('button', { name: 'Audiolivros' }));
    // Os dois trechos do dia viram uma linha com o total e onde parou.
    expect(
      history.getByText(
        'Audiolivro · 3 h 5 min ouvidos · parou em 3 h 5 min · 2 registros',
      ),
    ).toBeInTheDocument();
    const toggle = history.getByRole('button', {
      name: 'Ver 2 registros de Sapiens',
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(
      history.getByText(
        /Audiolivro · 2 h 20 min ouvidos · parou em 2 h 20 min/,
      ),
    ).toBeInTheDocument();
    expect(
      history.getByText(/Audiolivro · 45 min ouvidos · parou em 3 h 5 min/),
    ).toBeInTheDocument();
    // Correção: a posição mostrada é onde a leitura terminou.
    historyAction('Sapiens, 45 min ouvidos', 'Editar');
    form = screen.getByRole('form', { name: 'Corrigir leitura' });
    expect(within(form).getByLabelText('Parei em')).toHaveTextContent(
      '3 h 5 min',
    );
    fireEvent.click(within(form).getByRole('button', { name: 'Cancelar' }));
    // Sessão anterior: começa em 0 e termina em 2 h 20 min, como no histórico.
    historyAction('Sapiens, 2 h 20 min ouvidos', 'Editar');
    form = screen.getByRole('form', { name: 'Corrigir leitura' });
    expect(within(form).getByLabelText('Parei em')).toHaveTextContent(
      '2 h 20 min',
    );
    selectTime(within(form).getByLabelText('Parei em'), '02:30');
    expect(form).toHaveTextContent(
      'Nesta sessão: 2 h 30 min ouvidos (de 0 min até 2 h 30 min).',
    );
    fireEvent.click(
      within(form).getByRole('button', { name: 'Salvar leitura' }),
    );
    expect(
      stored().records.readings.map((entry: { pages: number }) => entry.pages),
    ).toEqual([150, 45]);
  });
  it('cadastra a Bíblia NTLH por capítulos e registra a leitura em capítulos', () => {
    open();
    let form = knowledgeForm('Cadastrar livro');
    type(form, 'Título do livro', 'Bíblia Sagrada');
    type(form, 'Versão ou edição (opcional)', 'NTLH');
    selectOption(within(form).getByLabelText('Formato'), 'E-book');
    selectOption(
      within(form).getByLabelText('Registrar progresso por'),
      'Capítulos',
    );
    type(form, 'Total de capítulos', '1189');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar livro' }),
    );
    expect(stored().records.books[0]).toEqual(
      expect.objectContaining({
        title: 'Bíblia Sagrada',
        edition: 'NTLH',
        format: 'ebook',
        unit: 'chapters',
        totalPages: 1189,
      }),
    );
    form = knowledgeForm('Registrar leitura');
    expect(form).toHaveTextContent('Restam 1189 capítulos.');
    type(form, 'Capítulos lidos neste registro', '3');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar leitura' }),
    );
    const row = within(screen.getByRole('region', { name: 'Lendo agora' }));
    expect(row.getByText('NTLH · E-book')).toBeInTheDocument();
    expect(
      row.getByText(/3 \/ 1189 capítulos · 1186 restantes/),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Capítulos · últimos 7 dias').nextSibling,
    ).toHaveTextContent('3');
    expect(
      screen.getByText('Páginas · últimos 7 dias').nextSibling,
    ).toHaveTextContent('0');
    // Total do dia no cabeçalho e o registro com capa e quantidade.
    const history = within(knowledgeHistory());
    expect(
      history.getByRole('heading', { level: 3, name: 'Hoje 3 capítulos' }),
    ).toBeInTheDocument();
    expect(history.getByText('Bíblia Sagrada').closest('li')).toHaveTextContent(
      '3 capítulos',
    );
  });
  it('importa livros de anos anteriores com capas, revisa e mostra por ano', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve(
              url.includes('googleapis') && url.includes('Dom')
                ? {
                    items: [
                      {
                        id: 'g1',
                        volumeInfo: {
                          title: 'Dom Casmurro',
                          authors: ['Machado de Assis'],
                          imageLinks: {
                            thumbnail: 'http://books.google.com/capa?id=g1',
                          },
                        },
                      },
                    ],
                  }
                : {},
            ),
        } as Response),
      ),
    );
    open();
    const history = knowledgeTab('Anos anteriores');
    fireEvent.click(
      within(history).getByRole('button', { name: 'Importar livros lidos' }),
    );
    let form = screen.getByRole('form', { name: 'Importar livros lidos' });
    // Seletor oficial no modo ano: abre já na grade de anos.
    fireEvent.click(within(form).getByLabelText('Ano das leituras'));
    const calendar = screen.getByRole('dialog', {
      name: 'Selecionar ano: Ano das leituras',
    });
    expect(
      within(calendar).getByRole('button', { name: 'Ano 2027' }),
    ).toBeDisabled();
    fireEvent.click(within(calendar).getByRole('button', { name: 'Ano 2024' }));
    expect(within(form).getByLabelText('Ano das leituras')).toHaveTextContent(
      '2024',
    );
    type(form, 'Livros lidos (um por linha)', '2030\nDuna');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Buscar capas e revisar' }),
    );
    expect(within(form).getByRole('alert')).toHaveTextContent(
      'Ano fora do intervalo',
    );
    type(
      form,
      'Livros lidos (um por linha)',
      'Dom Casmurro\nLivro errado\n2023\nDuna - Frank Herbert',
    );
    fireEvent.click(
      within(form).getByRole('button', { name: 'Buscar capas e revisar' }),
    );
    form = await screen.findByRole('form', { name: 'Revisar importação' });
    expect(form).toHaveTextContent(
      '3 livros prontos para salvar; 1 capa encontrada.',
    );
    fireEvent.click(
      within(form).getByRole('button', {
        name: 'Remover Livro errado da importação',
      }),
    );
    expect(localStorage.getItem(PLAYER_STORAGE_KEY)).toBeNull();
    fireEvent.click(
      within(form).getByRole('button', { name: 'Salvar 2 livros' }),
    );
    expect(stored().records.pastReads).toEqual([
      expect.objectContaining({
        year: 2024,
        title: 'Dom Casmurro',
        author: 'Machado de Assis',
        coverUrl: 'https://books.google.com/capa?id=g1',
      }),
      expect.objectContaining({
        year: 2023,
        title: 'Duna',
        author: 'Frank Herbert',
      }),
    ]);
    // Só registro: nenhum XP de leitura.
    expect(stored().records.readings).toEqual([]);
    // Um ano por vez: o mais recente aparece e os outros ficam nos botões.
    const yearPicker = within(
      screen.getByRole('group', { name: 'Escolher ano' }),
    );
    expect(
      yearPicker.getAllByRole('button').map((item) => item.textContent),
    ).toEqual(['2023', '2024']);
    expect(yearPicker.getByRole('button', { name: '2024' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.queryByRole('region', { name: 'Lidos em 2023' })).toBeNull();
    fireEvent.click(yearPicker.getByRole('button', { name: '2023' }));
    expect(
      screen.getByRole('region', { name: 'Lidos em 2023' }),
    ).toHaveTextContent('Duna');
    expect(
      screen
        .getAllByRole('heading', { level: 3 })
        .map((item) => item.textContent),
    ).toEqual(['2023 · 1 livro']);
    fireEvent.click(yearPicker.getByRole('button', { name: '2024' }));
    const y2024 = within(screen.getByRole('region', { name: 'Lidos em 2024' }));
    expect(y2024.getByText('Dom Casmurro')).toBeInTheDocument();
    expect(y2024.getByText('Machado de Assis')).toBeInTheDocument();
    fireEvent.click(
      y2024.getByRole('button', { name: 'Remover Dom Casmurro, lido em 2024' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar remoção' }));
    expect(stored().records.pastReads).toHaveLength(1);
  });
  it('registra a leitura de hoje com um toque em Lendo agora e permite desfazer', async () => {
    open();
    const form = knowledgeForm('Cadastrar livro');
    type(form, 'Título do livro', 'Bíblia Sagrada');
    selectOption(
      within(form).getByLabelText('Registrar progresso por'),
      'Capítulos',
    );
    type(form, 'Total de capítulos', '1189');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar livro' }),
    );
    const now = within(screen.getByRole('region', { name: 'Lendo agora' }));
    fireEvent.click(
      now.getByRole('button', {
        name: 'Registrar 3 capítulos hoje em Bíblia Sagrada',
      }),
    );
    expect(stored().records.readings).toEqual([
      expect.objectContaining({ pages: 3, date: '2026-11-13' }),
    ]);
    // Confirmação visual depois da gravação, com o progresso real e Desfazer.
    const toast = await screen.findByText('+3 capítulos em “Bíblia Sagrada”');
    expect(toast.closest('.feedback-toast')).toHaveTextContent(
      '3/1189 capítulos · 0%',
    );
    // Brilho verde rápido no próprio botão tocado.
    const button = now.getByRole('button', {
      name: 'Registrar 3 capítulos hoje em Bíblia Sagrada',
    });
    expect(button.querySelector('.book-row__glow')).toBeInTheDocument();
    // Some por temporizador, mesmo sem animação (movimento reduzido).
    await waitFor(() =>
      expect(button.querySelector('.book-row__glow')).toBeNull(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(stored().records.readings).toEqual([]);
    expect(await screen.findByText('Registro desfeito')).toBeInTheDocument();
    fireEvent.click(
      now.getByRole('button', {
        name: 'Registrar 1 capítulo hoje em Bíblia Sagrada',
      }),
    );
    expect(now.getByText(/1 \/ 1189 capítulos/)).toBeInTheDocument();
  });

  it('mostra o gráfico de livros lidos por ano com valores e alternativa em tabela', () => {
    localStorage.setItem(
      PLAYER_STORAGE_KEY,
      JSON.stringify({
        version: 10,
        data: {
          ...createInitialPlayerState(),
          records: {
            ...emptyRecords(),
            pastReads: [
              { id: 'a', year: 2023, title: 'A' },
              { id: 'b', year: 2023, title: 'B' },
              { id: 'c', year: 2025, title: 'C' },
            ],
          },
        },
      }),
    );
    open();
    const chart = within(
      screen.getByRole('region', { name: 'Livros lidos por ano' }),
    );
    expect(chart.getByText('3 livros no total')).toBeInTheDocument();
    const bars = chart.getAllByRole('img');
    expect(bars.map((bar) => bar.getAttribute('aria-label'))).toEqual([
      '2023: 2 livros (2 importados)',
      '2024: 0 livros',
      '2025: 1 livro (1 importado)',
    ]);
    fireEvent.focus(bars[0]!);
    expect(
      chart.getByText('2023 · 2 livros (2 importados)'),
    ).toBeInTheDocument();
    fireEvent.keyDown(bars[0]!, { key: 'End' });
    expect(bars[2]).toHaveFocus();
    expect(chart.getByRole('row', { name: '2025 1 1 0' })).toBeInTheDocument();
  });
  it('confirma visualmente cadastro, leitura, conclusão, sessão e importação', async () => {
    open();
    let form = knowledgeForm('Cadastrar livro');
    type(form, 'Título do livro', 'Curto');
    type(form, 'Total de páginas', '20');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar livro' }),
    );
    expect(await screen.findByText('Livro adicionado')).toBeInTheDocument();
    expect(
      screen.getByText('“Curto” está em Lendo agora.'),
    ).toBeInTheDocument();
    form = knowledgeForm('Registrar leitura');
    type(form, 'Páginas lidas neste registro', '5');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar leitura' }),
    );
    expect(
      await screen.findByText('+5 páginas em “Curto”'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Concluir Curto' }));
    expect(await screen.findByText('Livro concluído!')).toBeInTheDocument();
    expect(
      screen.getByText('Parabéns, você terminou “Curto”.'),
    ).toBeInTheDocument();
    form = knowledgeForm('Registrar sessão de estudo');
    type(form, 'Assunto', 'Inglês');
    selectTime(within(form).getByLabelText('Duração da sessão'), '00:30');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar sessão' }),
    );
    expect(await screen.findByText('Sessão registrada')).toBeInTheDocument();
    expect(screen.getByText('Idioma: Inglês · 30 min')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar aviso' }));
    expect(screen.queryByText('Sessão registrada')).toBeNull();
    const history = knowledgeTab('Anos anteriores');
    fireEvent.click(
      within(history).getByRole('button', { name: 'Importar livros lidos' }),
    );
    form = screen.getByRole('form', { name: 'Importar livros lidos' });
    type(form, 'Livros lidos (um por linha)', '2023\nA\n2024\nB');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Buscar capas e revisar' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Salvar 2 livros' }),
    );
    expect(
      await screen.findByText('2 livros adicionados ao histórico'),
    ).toBeInTheDocument();
    expect(screen.getByText('De 2023 a 2024.')).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Lidos em 2024' }),
    ).toHaveAttribute('data-highlighted', 'true');
  });

  it('edita o livro numa tela própria e volta com a confirmação', async () => {
    open();
    const form = knowledgeForm('Cadastrar livro');
    type(form, 'Título do livro', 'Rascunho');
    type(form, 'Total de páginas', '100');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar livro' }),
    );
    const id = stored().records.books[0].id;
    fireEvent.click(
      screen.getByRole('button', { name: 'Editar livro Rascunho' }),
    );
    expect(window.location.pathname).toBe(`/conhecimento/livro/${id}`);
    // O cadastro da página não é reaproveitado: a edição tem tela própria.
    expect(screen.queryByRole('form', { name: 'Cadastrar livro' })).toBeNull();
    const edit = screen.getByRole('form', { name: 'Editar livro' });
    expect(
      screen.getByRole('region', { name: 'Situação do livro' }),
    ).toHaveTextContent('0 / 100 páginas · 0%');
    type(edit, 'Título do livro', 'Versão final');
    fireEvent.click(within(edit).getByRole('button', { name: 'Salvar livro' }));
    expect(await screen.findByText('Livro atualizado')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/conhecimento');
    expect(stored().records.books[0].title).toBe('Versão final');
    expect(
      within(screen.getByRole('region', { name: 'Lendo agora' }))
        .getByText('Versão final')
        .closest('li'),
    ).toHaveAttribute('data-highlighted', 'true');
    // Cancelar volta sem alterar nada.
    fireEvent.click(
      screen.getByRole('button', { name: 'Editar livro Versão final' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(window.location.pathname).toBe('/conhecimento');
  });

  it('procura e troca a capa na edição do livro, gravando só ao salvar', async () => {
    open();
    const form = knowledgeForm('Cadastrar livro');
    type(form, 'Título do livro', 'Dom Casmurro');
    type(form, 'Autor (opcional)', 'Machado de Assis');
    type(form, 'Total de páginas', '256');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar livro' }),
    );
    expect(stored().records.books[0].coverUrl).toBeUndefined();
    // O cadastro não achou capa: a edição oferece procurar.
    const fetcher = vi.fn((url: string) =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve(
            url.includes('googleapis')
              ? {
                  items: [
                    {
                      id: 'g1',
                      volumeInfo: {
                        title: 'Dom Casmurro',
                        publishedDate: '2016',
                        imageLinks: {
                          thumbnail: 'https://books.google.com/capa?id=g1',
                        },
                      },
                    },
                  ],
                }
              : {
                  docs: [
                    {
                      key: '/works/OL1W',
                      title: 'Dom Casmurro',
                      cover_i: 42,
                      first_publish_year: 1899,
                    },
                  ],
                },
          ),
      } as Response),
    );
    vi.stubGlobal('fetch', fetcher);
    fireEvent.click(
      screen.getByRole('button', { name: 'Editar livro Dom Casmurro' }),
    );
    const edit = screen.getByRole('form', { name: 'Editar livro' });
    fireEvent.click(
      within(edit).getByRole('button', { name: 'Procurar capa' }),
    );
    const panel = within(
      within(edit).getByRole('region', { name: 'Procurar capa' }),
    );
    const query = panel.getByLabelText('Buscar capa por título, autor ou ISBN');
    expect(query).toHaveValue('Dom Casmurro Machado de Assis');
    expect(query).toHaveFocus();
    const choice = await panel.findByRole('button', {
      name: 'Usar capa de Dom Casmurro, 1899',
    });
    expect(
      panel.getByText('2 capas encontradas. Escolha uma e salve o livro.'),
    ).toBeInTheDocument();
    expect(String(fetcher.mock.calls[0]![0])).toContain(
      'q=Dom%20Casmurro%20Machado%20de%20Assis',
    );
    // Enter no campo busca de novo em vez de salvar o livro.
    fireEvent.keyDown(query, { key: 'Enter' });
    expect(stored().records.books[0].coverUrl).toBeUndefined();
    fireEvent.click(choice);
    expect(choice).toHaveAttribute('aria-pressed', 'true');
    expect(stored().records.books[0].coverUrl).toBeUndefined();
    fireEvent.click(within(edit).getByRole('button', { name: 'Salvar livro' }));
    expect(await screen.findByText('Livro atualizado')).toBeInTheDocument();
    expect(stored().records.books[0].coverUrl).toBe(
      'https://covers.openlibrary.org/b/id/42-M.jpg',
    );
  });

  it('avisa quando a busca de capa falha', async () => {
    open();
    const form = knowledgeForm('Cadastrar livro');
    type(form, 'Título do livro', 'Sem rede');
    type(form, 'Total de páginas', '10');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar livro' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Editar livro Sem rede' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Procurar capa' }));
    expect(
      await screen.findByText(/Não foi possível buscar capas agora/),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Fechar busca de capa' }),
    );
    expect(screen.queryByRole('region', { name: 'Procurar capa' })).toBeNull();
  });

  it('mostra aviso quando o livro da tela de edição não existe', () => {
    window.history.replaceState(null, '', '/conhecimento/livro/inexistente');
    render(<App />);
    expect(screen.getByText('Livro não encontrado')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Voltar a Conhecimento' }),
    );
    expect(window.location.pathname).toBe('/conhecimento');
  });
  it('remove livros de Lendo agora, dos concluídos e pela tela de edição, com confirmação', async () => {
    open();
    for (const [title, total] of [
      ['Em andamento', '100'],
      ['Terminado', '10'],
      ['Pela edição', '50'],
    ]) {
      const form = knowledgeForm('Cadastrar livro');
      type(form, 'Título do livro', title!);
      type(form, 'Total de páginas', total!);
      fireEvent.click(
        within(form).getByRole('button', { name: 'Adicionar livro' }),
      );
    }
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Registrar 5 páginas hoje em Em andamento',
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Concluir Terminado' }));
    // Lendo agora: a confirmação explica o que sai e Cancelar não apaga.
    fireEvent.click(
      screen.getByRole('button', { name: 'Remover livro Em andamento' }),
    );
    expect(
      screen.getByText(/“Em andamento” será removido com 1 leitura registrada/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(stored().records.books).toHaveLength(3);
    fireEvent.click(
      screen.getByRole('button', { name: 'Remover livro Em andamento' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar remoção' }));
    expect(await screen.findByText('Livro removido')).toBeInTheDocument();
    expect(
      stored().records.books.map((book: { title: string }) => book.title),
    ).toEqual(['Terminado', 'Pela edição']);
    expect(stored().records.readings).toHaveLength(1);
    // Livros concluídos: aba própria, remover pelo menu Ações.
    knowledgeTab('Concluídos');
    const done = within(
      screen.getByRole('region', { name: 'Livros concluídos' }),
    );
    fireEvent.click(done.getByRole('button', { name: 'Ações de Terminado' }));
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Remover livro Terminado' }),
    );
    expect(
      done.getByText(/“Terminado” será removido com 1 leitura registrada/),
    ).toBeInTheDocument();
    fireEvent.click(done.getByRole('button', { name: 'Confirmar remoção' }));
    expect(stored().records.readings).toEqual([]);
    // Tela de edição: remove e volta para Conhecimento com o aviso.
    fireEvent.click(
      screen.getByRole('button', { name: 'Editar livro Pela edição' }),
    );
    const danger = within(
      screen.getByRole('region', { name: 'Remover livro' }),
    );
    fireEvent.click(
      danger.getByRole('button', { name: 'Remover livro Pela edição' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar remoção' }));
    expect(await screen.findByText('Livro removido')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/conhecimento');
    expect(stored().records.books).toEqual([]);
  });
  it('abre os formulários em janela pelos botões do topo, inclusive para audiolivro', () => {
    open();
    // Nada aberto sem motivo: sem livros, o botão principal é cadastrar.
    expect(screen.queryByRole('form')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Registrar leitura' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar livro' }));
    let form = screen.getByRole('form', { name: 'Cadastrar livro' });
    expect(form.closest('dialog')).toHaveAttribute(
      'aria-label',
      'Cadastrar livro',
    );
    type(form, 'Título do livro', 'Papel');
    type(form, 'Total de páginas', '100');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar livro' }),
    );
    expect(screen.queryByRole('form')).toBeNull();
    form = knowledgeForm('Cadastrar livro');
    type(form, 'Título do livro', 'Sapiens');
    selectOption(within(form).getByLabelText('Formato'), 'Audiolivro');
    selectTime(
      within(form).getByLabelText('Duração total do audiolivro'),
      '10:00',
    );
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar livro' }),
    );
    // “Registrar leitura” serve para livros e audiolivros.
    form = knowledgeForm('Registrar leitura');
    expect(
      within(form).getByLabelText('Páginas lidas neste registro'),
    ).toBeInTheDocument();
    selectOption(within(form).getByLabelText('Livro da leitura'), 'Sapiens');
    selectTime(within(form).getByLabelText('Parei em'), '01:00');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar leitura' }),
    );
    expect(stored().records.readings).toEqual([
      expect.objectContaining({ pages: 60 }),
    ]);
    // Corrigir pelo histórico abre a janela já no livro da leitura.
    form = knowledgeForm('Registrar leitura');
    expect(within(form).getByLabelText('Livro da leitura')).toHaveTextContent(
      'Papel',
    );
    fireEvent.click(within(form).getByRole('button', { name: 'Cancelar' }));
    historyAction('Sapiens, 1 h ouvidos', 'Editar');
    form = screen.getByRole('form', { name: 'Corrigir leitura' });
    expect(within(form).getByLabelText('Livro da leitura')).toHaveTextContent(
      'Sapiens',
    );
    expect(within(form).getByLabelText('Parei em')).toHaveTextContent('1 h');
  });
});
