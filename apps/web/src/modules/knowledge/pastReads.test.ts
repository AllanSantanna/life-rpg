import { describe, expect, it, vi } from 'vitest';
import { applyRecordCommand, isLifeRecords } from '../records/commands';
import { recordReward } from '../records/progression';
import { emptyRecords } from '../records/types';
import { realAchievements } from '../gamification/realProgress';
import { emptyGoals } from '../goals/types';
import { findCovers, parsePastReads } from './pastReads';

const today = '2026-11-20';

describe('Lista de livros de anos anteriores', () => {
  it('lê um livro por linha, autor opcional e anos como separadores', () => {
    const { drafts, duplicates, invalidYears } = parsePastReads(
      [
        'Dom Casmurro - Machado de Assis',
        '  ',
        '1. O Alquimista',
        '2023',
        '• Sapiens – Yuval Noah Harari',
        '- Duna',
        '2022:',
        'Duna',
        'duna',
      ].join('\n'),
      2025,
      2026,
    );
    expect(drafts).toEqual([
      { year: 2025, title: 'Dom Casmurro', author: 'Machado de Assis' },
      { year: 2025, title: 'O Alquimista' },
      { year: 2023, title: 'Sapiens', author: 'Yuval Noah Harari' },
      { year: 2023, title: 'Duna' },
      { year: 2022, title: 'Duna' },
    ]);
    expect(duplicates).toBe(1);
    expect(invalidYears).toEqual([]);
  });
  it('ignora livros já salvos e aponta anos fora do intervalo', () => {
    const result = parsePastReads('Duna\n2030\nOutro\n1850', 2024, 2026, [
      { id: 'x', year: 2024, title: 'DUNA' },
    ]);
    expect(result.drafts).toEqual([{ year: 2024, title: 'Outro' }]);
    expect(result.duplicates).toBe(1);
    expect(result.invalidYears).toEqual(['2030', '1850']);
  });
  it('busca capas preservando o título digitado e segue sem capa em falhas', async () => {
    const search = vi.fn((query: string) =>
      query.startsWith('Falha')
        ? Promise.reject(new Error('offline'))
        : Promise.resolve(
            query.startsWith('Dom')
              ? [
                  {
                    key: 'g',
                    title: 'Dom Casmurro (edição comentada)',
                    author: 'Machado de Assis',
                    coverUrl: 'https://capa/dom.jpg',
                    source: 'google' as const,
                  },
                ]
              : [],
          ),
    );
    const progress: number[] = [];
    const items = await findCovers(
      [
        { year: 2024, title: 'Dom Casmurro' },
        { year: 2024, title: 'Falha', author: 'Alguém' },
        { year: 2024, title: 'Sem resultado' },
      ],
      { search, onProgress: (done) => progress.push(done) },
    );
    expect(items).toEqual([
      {
        draft: { year: 2024, title: 'Dom Casmurro' },
        coverUrl: 'https://capa/dom.jpg',
        author: 'Machado de Assis',
      },
      { draft: { year: 2024, title: 'Falha', author: 'Alguém' } },
      { draft: { year: 2024, title: 'Sem resultado' } },
    ]);
    expect(search).toHaveBeenCalledWith('Falha Alguém');
    expect(progress.sort()).toEqual([1, 2, 3]);
  });
});

describe('Registro de livros de anos anteriores', () => {
  it('importa e remove sem gerar XP nem conquistas de livros', () => {
    let records = applyRecordCommand(
      emptyRecords(),
      {
        type: 'importPastReads',
        values: [
          {
            id: 'p1',
            year: 2024,
            title: 'Dom Casmurro',
            author: 'Machado de Assis',
            coverUrl: 'https://capa/dom.jpg',
          },
          { id: 'p2', year: 2023, title: 'Duna' },
        ],
      },
      today,
    );
    expect(records.pastReads).toHaveLength(2);
    expect(recordReward(records, [], today)).toBe(0);
    const unlocked = realAchievements({
      records,
      missions: [],
      goals: emptyGoals(),
      today,
    }).filter((item) => item.unlocked);
    expect(unlocked).toEqual([]);
    records = applyRecordCommand(
      records,
      { type: 'deletePastRead', id: 'p1' },
      today,
    );
    expect(records.pastReads!.map((item) => item.id)).toEqual(['p2']);
  });
  it('recusa ano futuro, lista vazia e dados inválidos', () => {
    expect(() =>
      applyRecordCommand(
        emptyRecords(),
        {
          type: 'importPastReads',
          values: [{ id: 'p', year: 2027, title: 'Futuro' }],
        },
        today,
      ),
    ).toThrow('Informe anos entre 1900 e 2026.');
    expect(() =>
      applyRecordCommand(
        emptyRecords(),
        { type: 'importPastReads', values: [] },
        today,
      ),
    ).toThrow('Adicione ao menos um livro.');
    expect(
      isLifeRecords({
        ...emptyRecords(),
        pastReads: [{ id: 'p', year: 2024.5, title: 'X' }],
      }),
    ).toBe(false);
    expect(
      isLifeRecords({
        ...emptyRecords(),
        pastReads: [
          { id: 'p', year: 2024, title: 'X', coverUrl: 'http://inseguro' },
        ],
      }),
    ).toBe(false);
  });
});
