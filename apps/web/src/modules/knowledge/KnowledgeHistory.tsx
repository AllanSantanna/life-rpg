import { useEffect, useState } from 'react';
import { Disclosure } from '../../shared/components/Disclosure';
import { Tabs } from '../../shared/components/Tabs';
import type { RecordCommand } from '../records/types';
import { bookProgress } from './calculations';
import { CompletedBooks } from './CompletedBooks';
import { KnowledgeTimeline } from './KnowledgeTimeline';
import { PastReads } from './PastReads';
import type { Book, PastRead, ReadingEntry, StudySession } from './types';

export type KnowledgeHistoryTab = 'timeline' | 'completed' | 'past';

/**
 * “Biblioteca e histórico”: uma única seção recolhida com abas (Linha do
 * tempo, Concluídos, Anos anteriores), para que só uma lista apareça por vez
 * e a página não cresça com o acervo. Cada aba ainda pagina o conteúdo.
 * Um destaque de importação (`ano:<AAAA>`) abre a aba de anos anteriores.
 */
export function KnowledgeHistory({
  books,
  readings,
  sessions,
  pastReads,
  today,
  highlight,
  run,
  onEditBook,
  onEditReading,
  onEditSession,
}: {
  books: readonly Book[];
  readings: readonly ReadingEntry[];
  sessions: readonly StudySession[];
  pastReads: readonly PastRead[];
  today: string;
  highlight: string | null;
  run: (command: RecordCommand) => string | null;
  onEditBook?: ((id: string) => void) | undefined;
  onEditReading: (id: string) => void;
  onEditSession: (id: string) => void;
}) {
  const [tab, setTab] = useState<KnowledgeHistoryTab>('timeline');
  useEffect(() => {
    if (highlight?.startsWith('ano:')) setTab('past');
  }, [highlight]);
  const completed = books.filter(
    (book) => bookProgress(book, readings).completed,
  ).length;
  return (
    <Disclosure title="Biblioteca e histórico">
      <Tabs
        label="Biblioteca e histórico"
        className="knowledge-history"
        active={tab}
        onChange={setTab}
        tabs={[
          {
            id: 'timeline',
            label: `Linha do tempo (${readings.length + sessions.length})`,
          },
          { id: 'completed', label: `Concluídos (${completed})` },
          { id: 'past', label: `Anos anteriores (${pastReads.length})` },
        ]}
      >
        {tab === 'timeline' && (
          <KnowledgeTimeline
            books={books}
            readings={readings}
            sessions={sessions}
            today={today}
            highlight={highlight}
            run={run}
            onEditReading={onEditReading}
            onEditSession={onEditSession}
          />
        )}
        {tab === 'completed' && (
          <CompletedBooks
            books={books}
            readings={readings}
            highlight={highlight}
            run={run}
            onEditBook={onEditBook}
          />
        )}
        {tab === 'past' && (
          <PastReads
            pastReads={pastReads}
            today={today}
            run={run}
            highlight={highlight}
          />
        )}
      </Tabs>
    </Disclosure>
  );
}
