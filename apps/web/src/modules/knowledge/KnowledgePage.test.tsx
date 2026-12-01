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
import { PLAYER_STORAGE_KEY } from '../../app/playerState';
import { selectOption } from '../../test/selectOption';
import { expandSection } from '../../test/disclosure';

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
    let form = screen.getByRole('form', { name: 'Registrar sessão de estudo' });
    selectOption(within(form).getByLabelText('Tipo de estudo'), 'Curso');
    type(form, 'Assunto', 'Python');
    type(form, 'Duração (minutos)', '50');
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
    // Histórico começa recolhido, com a contagem no título.
    const toggle = screen.getByRole('button', {
      name: 'Sessões de estudo (1)',
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Python')).toBeNull();
    const list = within(expandSection('Sessões de estudo'));
    expect(list.getByText('Python')).toBeInTheDocument();
    fireEvent.click(
      list.getByRole('button', { name: /Editar sessão Curso: Python/ }),
    );
    form = screen.getByRole('form', { name: 'Corrigir sessão de estudo' });
    type(form, 'Duração (minutos)', '1441');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Salvar sessão' }),
    );
    // Acima de 24 h: o campo recusa o envio e nada é gravado.
    expect(stored().records.studySessions[0].minutes).toBe(50);
    type(form, 'Duração (minutos)', '90');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Salvar sessão' }),
    );
    expect(stored().records.studySessions[0].minutes).toBe(90);
    expect(list.getByText(/1 h 30 min/)).toBeInTheDocument();
    fireEvent.click(
      list.getByRole('button', { name: /Excluir sessão Curso: Python/ }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar exclusão' }));
    expect(stored().records.studySessions).toEqual([]);
  });

  it('preenche título, autor, páginas e capa pela busca, sem salvar antes de confirmar', async () => {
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
    const form = screen.getByRole('form', { name: 'Cadastrar livro' });
    const search = within(form).getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'dom casmurro' } });
    // Enter busca, não envia o formulário do livro.
    fireEvent.keyDown(search, { key: 'Enter' });
    fireEvent.click(
      await within(form).findByRole('button', {
        name: 'Usar dados de Dom Casmurro',
      }),
    );
    expect(localStorage.getItem(PLAYER_STORAGE_KEY)).toBeNull();
    expect(within(form).getByLabelText('Título do livro')).toHaveValue(
      'Dom Casmurro',
    );
    expect(within(form).getByLabelText('Autor (opcional)')).toHaveValue(
      'Machado de Assis',
    );
    expect(within(form).getByLabelText('Total de páginas')).toHaveValue(256);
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
    const row = within(
      screen.getByRole('region', { name: 'Livros em andamento' }),
    );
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
    const form = screen.getByRole('form', { name: 'Cadastrar livro' });
    fireEvent.change(within(form).getByRole('searchbox'), {
      target: { value: 'qualquer' },
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Buscar' }));
    await waitFor(() =>
      expect(form).toHaveTextContent(
        'Não foi possível buscar os dados do livro',
      ),
    );
  });

  it('audiolivro registra minutos e mostra ritmo e previsão', () => {
    open();
    let form = screen.getByRole('form', { name: 'Cadastrar livro' });
    type(form, 'Título do livro', 'Sapiens');
    selectOption(within(form).getByLabelText('Formato'), 'Audiolivro');
    type(form, 'Duração total (minutos)', '600');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar livro' }),
    );
    expect(stored().records.books[0]).toMatchObject({
      format: 'audio',
      totalPages: 600,
    });
    form = screen.getByRole('form', { name: 'Registrar leitura' });
    type(form, 'Minutos ouvidos neste registro', '140');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar leitura' }),
    );
    const row = within(
      screen.getByRole('region', { name: 'Livros em andamento' }),
    );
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
  });
  it('cadastra a Bíblia NTLH por capítulos e registra a leitura em capítulos', () => {
    open();
    let form = screen.getByRole('form', { name: 'Cadastrar livro' });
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
    form = screen.getByRole('form', { name: 'Registrar leitura' });
    expect(form).toHaveTextContent('Restam 1189 capítulos.');
    type(form, 'Capítulos lidos neste registro', '3');
    fireEvent.click(
      within(form).getByRole('button', { name: 'Adicionar leitura' }),
    );
    const row = within(
      screen.getByRole('region', { name: 'Livros em andamento' }),
    );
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
    expect(
      within(expandSection('Histórico de leitura')).getByText(/3 capítulos/),
    ).toBeInTheDocument();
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
    const history = expandSection('Livros lidos em anos anteriores');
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
    const y2024 = within(screen.getByRole('region', { name: 'Lidos em 2024' }));
    expect(y2024.getByText('Dom Casmurro')).toBeInTheDocument();
    expect(y2024.getByText('Machado de Assis')).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Lidos em 2023' }),
    ).toHaveTextContent('Duna');
    const years = screen
      .getAllByRole('heading', { level: 3 })
      .map((item) => item.textContent);
    expect(years).toEqual(['2024 · 1 livro', '2023 · 1 livro']);
    fireEvent.click(
      y2024.getByRole('button', { name: 'Remover Dom Casmurro, lido em 2024' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar remoção' }));
    expect(stored().records.pastReads).toHaveLength(1);
  });
});
