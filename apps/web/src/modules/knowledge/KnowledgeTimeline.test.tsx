import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { shiftDate } from '../records/dates';
import { KnowledgeTimeline, TIMELINE_PAGE_DAYS } from './KnowledgeTimeline';
import type { Book, ReadingEntry, StudySession } from './types';

afterEach(cleanup);
const today = '2026-11-13';
const books: Book[] = [
  { id: 'b', title: 'Curto', totalPages: 30 },
  { id: 'a', title: 'Sapiens', totalPages: 600, format: 'audio' },
];

function show(
  readings: ReadingEntry[],
  sessions: StudySession[] = [],
  run = vi.fn(() => null),
) {
  render(
    <KnowledgeTimeline
      books={books}
      readings={readings}
      sessions={sessions}
      today={today}
      highlight={null}
      run={run}
      onEditReading={vi.fn()}
      onEditSession={vi.fn()}
    />,
  );
  return {
    run,
    region: within(
      screen.getByRole('region', { name: 'Histórico de leitura e estudo' }),
    ),
  };
}

describe('Linha do tempo de Conhecimento', () => {
  it('agrupa por dia com totais, marca a conclusão e filtra', () => {
    const { region } = show(
      [
        { id: 'r1', bookId: 'b', pages: 10, date: '2026-11-01' },
        { id: 'r2', bookId: 'b', pages: 20, date: today },
        { id: 'r3', bookId: 'a', pages: 45, date: shiftDate(today, -1) },
      ],
      [
        {
          id: 's1',
          date: today,
          kind: 'language',
          subject: 'Inglês',
          minutes: 30,
        },
      ],
    );
    expect(
      region
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual([
      'Hoje20 páginas · 30 min',
      'Ontem45 min',
      '1 de novembro10 páginas',
    ]);
    // A leitura que completou o livro ganha o marco de conclusão.
    expect(
      region.getByText('Concluiu o livro').closest('li'),
    ).toHaveTextContent('Curto');
    expect(region.getAllByText('Concluiu o livro')).toHaveLength(1);
    fireEvent.click(region.getByRole('button', { name: 'Livros' }));
    expect(region.queryByText('Inglês')).toBeNull();
    expect(region.queryByText('Sapiens')).toBeNull();
    expect(region.getAllByText('Curto')).toHaveLength(2);
    fireEvent.click(region.getByRole('button', { name: 'Sessões' }));
    expect(region.getByText('Inglês')).toBeInTheDocument();
    expect(region.getByRole('button', { name: 'Sessões' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('junta os registros do mesmo livro no dia numa linha', () => {
    const { region, run } = show(
      [
        { id: 'r1', bookId: 'b', pages: 5, date: today },
        { id: 'r2', bookId: 'b', pages: 5, date: today },
        { id: 'r3', bookId: 'b', pages: 10, date: today },
        { id: 'r4', bookId: 'b', pages: 5, date: shiftDate(today, -1) },
      ],
      [
        {
          id: 's1',
          date: today,
          kind: 'language',
          subject: 'Inglês',
          minutes: 30,
        },
      ],
    );
    const day = within(region.getByRole('region', { name: 'Hoje' }));
    // Uma linha para o livro (total do dia) e outra para a sessão.
    expect(day.getAllByRole('listitem')).toHaveLength(2);
    expect(day.getByText('20 páginas · 3 registros')).toBeInTheDocument();
    expect(day.queryByRole('button', { name: /^Ações de Curto/ })).toBeNull();
    // Dia com um registro só continua com o menu direto.
    expect(
      within(region.getByRole('region', { name: 'Ontem' })).getByRole(
        'button',
        { name: 'Ações de Curto, 5 páginas' },
      ),
    ).toBeInTheDocument();
    fireEvent.click(
      day.getByRole('button', { name: 'Ver 3 registros de Curto' }),
    );
    expect(
      day.getAllByRole('button', { name: /^Ações de Curto/ }),
    ).toHaveLength(3);
    fireEvent.click(
      day.getByRole('button', { name: 'Ações de Curto, 10 páginas' }),
    );
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Excluir Curto, 10 páginas' }),
    );
    fireEvent.click(day.getByRole('button', { name: 'Confirmar exclusão' }));
    expect(run).toHaveBeenCalledWith({ type: 'deleteReading', id: 'r3' });
    fireEvent.click(
      day.getByRole('button', { name: 'Ocultar registros de Curto' }),
    );
    expect(day.queryByRole('button', { name: /^Ações de Curto/ })).toBeNull();
  });

  it('mostra os dias aos poucos', () => {
    const readings = Array.from(
      { length: TIMELINE_PAGE_DAYS + 3 },
      (_, index) => ({
        id: `r${index}`,
        bookId: 'a',
        pages: 1,
        date: shiftDate(today, -index),
      }),
    );
    const { region } = show(readings);
    expect(region.getAllByRole('heading', { level: 3 })).toHaveLength(
      TIMELINE_PAGE_DAYS,
    );
    fireEvent.click(
      region.getByRole('button', { name: 'Mostrar mais dias (3 restantes)' }),
    );
    expect(region.getAllByRole('heading', { level: 3 })).toHaveLength(
      TIMELINE_PAGE_DAYS + 3,
    );
    expect(
      region.queryByRole('button', { name: /Mostrar mais dias/ }),
    ).toBeNull();
  });

  it('exclui pelo menu Ações com a confirmação oficial na linha', () => {
    const { region, run } = show([
      { id: 'r1', bookId: 'b', pages: 10, date: today },
    ]);
    fireEvent.click(
      region.getByRole('button', { name: 'Ações de Curto, 10 páginas' }),
    );
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Excluir Curto, 10 páginas' }),
    );
    const confirm = region.getByRole('group', {
      name: 'Confirmar excluir curto, 10 páginas',
    });
    expect(confirm).toHaveTextContent('O registro de 10 páginas será excluído');
    // Cancelar volta ao menu sem excluir.
    fireEvent.click(within(confirm).getByRole('button', { name: 'Cancelar' }));
    expect(run).not.toHaveBeenCalled();
    fireEvent.click(
      region.getByRole('button', { name: 'Ações de Curto, 10 páginas' }),
    );
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Excluir Curto, 10 páginas' }),
    );
    fireEvent.click(region.getByRole('button', { name: 'Confirmar exclusão' }));
    expect(run).toHaveBeenCalledWith({ type: 'deleteReading', id: 'r1' });
  });
});
