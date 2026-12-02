import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../shared/components/Icon';
import { CustomSelect } from '../../shared/components/CustomSelect';
import { plural } from '../../shared/lib/plural';
import { displayDate } from '../records/dates';
import { newId } from '../records/form';
import {
  Actions,
  DateField,
  Empty,
  Field,
  RecordForm,
} from '../records/RecordUI';
import type {
  RecordCommand,
  RecordPageProps,
  SaveOutcome,
} from '../records/types';
import { saveErrorMessages } from '../records/useConfirmedCommand';
import { useMoney } from './privacy';
import type { PendingDeletion } from './DeleteConfirmation';
import { Disclosure } from '../../shared/components/Disclosure';
import { CategoryField } from './CategoryField';
import { EssentialField } from './EssentialField';
import { FinanceHelp } from './FinanceHelp';
import { InlineForm, SwitchField } from './FinanceLayout';
import { movementFromForm } from './financeForms';
import {
  ALL,
  filterMovements,
  HISTORY_PAGE_SIZE,
  matchesSearch,
  movementCategories,
  type MovementFilters,
} from './historyFilters';
import { MoneyInput } from './MoneyInput';
import { unitsToDecimal } from './monetary';
import { frequencyLabels, occurrenceMovementId } from './recurrence';
import type { MoneyMovement, RecurrenceFrequency } from './types';
import { walletOperations } from './walletLink';

/** Rascunho do formulário: `id` nulo cria; texto edita a movimentação. */
export interface MovementDraft {
  id: string | null;
  kind: MoneyMovement['kind'];
  /**
   * Valores iniciais de uma nova movimentação (Repetir ou confirmação de
   * recorrência). Não inclui IDs, conta ou vínculos do registro de origem.
   */
  prefill?: Pick<MoneyMovement, 'description' | 'amountCents' | 'category'> &
    Partial<Pick<MoneyMovement, 'essential'>> & {
      date?: string;
    };
  /** Ocorrência de recorrência confirmada ao salvar. */
  occurrence?: { ruleId: string; date: string };
}

/**
 * Formulário de receita/despesa. Não há escolha de conta: registros novos ficam
 * sem `accountId`, isto é, na carteira interna única; a edição mantém o
 * `accountId` de registros anteriores para não mudar saldos já calculados.
 */
export function MovementForm({
  records,
  today,
  draft,
  run,
  onClose,
}: Pick<RecordPageProps, 'records' | 'today'> & {
  draft: MovementDraft;
  run: (command: RecordCommand) => string | null;
  onClose: () => void;
}) {
  const saved = useRef(false);
  const movement = records.movements.find((item) => item.id === draft.id);
  const occurrence = movement ? undefined : draft.occurrence;
  const initial = movement ?? draft.prefill;
  const [kind, setKind] = useState(movement?.kind ?? draft.kind);
  const [repeat, setRepeat] = useState(false);
  const [frequency, setFrequency] = useState<RecurrenceFrequency>('monthly');
  const confirmLabel =
    draft.kind === 'income' ? 'Confirmar recebimento' : 'Confirmar pagamento';
  return (
    <InlineForm>
      <RecordForm
        title={
          movement
            ? 'Editar movimentação'
            : occurrence
              ? confirmLabel
              : 'Nova movimentação'
        }
        onSubmit={(data) => {
          // Evita gravar duas vezes por cliques repetidos antes de fechar.
          if (saved.current) return null;
          let command: RecordCommand;
          if (occurrence) {
            const id = occurrenceMovementId(occurrence.ruleId, occurrence.date);
            command = {
              type: 'confirmRecurrence',
              value: { ...movementFromForm(data, id), recurrence: occurrence },
            };
          } else if (!movement && repeat) {
            const ruleId = newId();
            const first = movementFromForm(data, '');
            const link = { ruleId, date: first.date };
            command = {
              type: 'saveRecurrence',
              rule: {
                id: ruleId,
                kind: first.kind,
                description: first.description,
                amountCents: first.amountCents,
                category: first.category,
                ...(first.essential !== undefined
                  ? { essential: first.essential }
                  : {}),
                frequency,
                startDate: first.date,
                status: 'active',
              },
              firstMovement: {
                ...first,
                id: occurrenceMovementId(ruleId, first.date),
                recurrence: link,
              },
            };
          } else {
            const value = movementFromForm(data, movement?.id ?? newId());
            command = {
              type: 'saveMovement',
              // A edição preserva o vínculo de uma ocorrência confirmada.
              value: movement?.recurrence
                ? { ...value, recurrence: movement.recurrence }
                : value,
            };
          }
          const error = run(command);
          if (!error) {
            saved.current = true;
            onClose();
          }
          return error;
        }}
      >
        <div className="record-fields">
          {occurrence ? (
            <input type="hidden" name="kind" value={draft.kind} />
          ) : (
            <Field label="Tipo de movimentação">
              <CustomSelect
                label="Tipo de movimentação"
                name="kind"
                value={kind}
                onChange={setKind}
                options={[
                  { value: 'income', label: 'Receita' },
                  { value: 'expense', label: 'Despesa' },
                ]}
              />
            </Field>
          )}
          <Field label="Descrição">
            <input
              name="description"
              maxLength={200}
              required
              defaultValue={initial?.description}
            />
          </Field>
          <Field label="Valor (R$)">
            <MoneyInput
              name="amount"
              required
              defaultValue={
                initial ? unitsToDecimal(initial.amountCents, 2) : ''
              }
            />
          </Field>
          <CategoryField
            movements={records.movements}
            kind={kind}
            defaultValue={initial?.category}
          />
          {kind === 'expense' && (
            <EssentialField defaultValue={initial?.essential} />
          )}
          <DateField
            today={today}
            value={movement?.date ?? draft.prefill?.date}
            label={occurrence ? 'Data do pagamento ou recebimento' : 'Data'}
          />
          {movement?.accountId !== undefined && (
            <input type="hidden" name="accountId" value={movement.accountId} />
          )}
        </div>
        {occurrence && (
          <p className="record-hint">
            Ocorrência prevista para {displayDate(occurrence.date)}.
          </p>
        )}
        {!movement && !occurrence && (
          <div className="finance-repeat">
            <SwitchField
              label="Repetir periodicamente"
              help={<FinanceHelp topic="repeat" />}
              checked={repeat}
              onChange={setRepeat}
            />
            {repeat && (
              <Field label="Frequência">
                <CustomSelect<RecurrenceFrequency>
                  label="Frequência"
                  value={frequency}
                  onChange={setFrequency}
                  options={(['weekly', 'monthly', 'yearly'] as const).map(
                    (value) => ({ value, label: frequencyLabels[value] }),
                  )}
                />
              </Field>
            )}
          </div>
        )}
        <Actions
          submit={
            movement
              ? 'Salvar movimentação'
              : occurrence
                ? confirmLabel
                : 'Adicionar movimentação'
          }
          cancel={movement ? 'Cancelar edição' : 'Cancelar'}
          onCancel={onClose}
        />
      </RecordForm>
    </InlineForm>
  );
}

type KindFilter = MovementFilters['kind'] | 'internal';
const kindFilters: readonly { value: KindFilter; label: string }[] = [
  { value: ALL, label: 'Todas' },
  { value: 'income', label: 'Receitas' },
  { value: 'expense', label: 'Despesas' },
  { value: 'internal', label: 'Internas' },
];

/**
 * Histórico de receitas e despesas na aba Carteira, recolhido por padrão. O período é
 * o mesmo mês dos indicadores mensais; tipo fica à vista e categoria em
 * “Filtros avançados”. A pesquisa rápida é o primeiro campo dentro do
 * histórico. “Internas” lista, somente para consulta, os aportes e retiradas que
 * movimentaram a Carteira (gerenciados na aba Investimentos), sem misturá-los
 * às receitas e despesas. Reutiliza os comandos de movimentação.
 *
 * Editar abre o mesmo `MovementForm` dentro do próprio item. O aviso de
 * sucesso só aparece depois que `whenSaved` confirma a gravação; uma falha de
 * gravação é mostrada no item, como alerta.
 */
export function MovementsPanel({
  records,
  today,
  month,
  onEdit,
  run,
  onDelete,
  whenSaved,
}: Pick<RecordPageProps, 'records' | 'today'> & {
  whenSaved?: RecordPageProps['whenSaved'] | undefined;
  month: string;
  onEdit: (draft: MovementDraft) => void;
  run: (command: RecordCommand) => string | null;
  onDelete: (pending: PendingDeletion) => void;
}) {
  const money = useMoney();
  const [filters, setFilters] = useState<{
    kind: KindFilter;
    accountId: string;
    category: string;
  }>({
    kind: ALL,
    accountId: ALL,
    category: ALL,
  });
  // Fica no painel: a pesquisa sobrevive ao recolher e reabrir o histórico.
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  // A paginação recomeça ao trocar de mês ou de filtro.
  const [page, setPage] = useState({ month, limit: HISTORY_PAGE_SIZE });
  const limit = page.month === month ? page.limit : HISTORY_PAGE_SIZE;
  const update = (next: Partial<typeof filters>) => {
    setFilters((value) => ({ ...value, ...next }));
    setPage({ month, limit: HISTORY_PAGE_SIZE });
  };
  const search = (value: string) => {
    setQuery(value);
    setPage({ month, limit: HISTORY_PAGE_SIZE });
  };
  const internal = filters.kind === 'internal';
  const items = useMemo(
    () =>
      internal
        ? []
        : filterMovements(records.movements, {
            ...filters,
            kind: filters.kind as MovementFilters['kind'],
            month,
            query: deferredQuery,
          }),
    [records.movements, filters, month, deferredQuery, internal],
  );
  const operations = useMemo(
    () =>
      internal && filters.category === ALL
        ? walletOperations(records)
            .filter(
              (item) =>
                item.date.startsWith(`${month}-`) &&
                matchesSearch(
                  { description: item.name, category: 'Investimentos' },
                  deferredQuery,
                ),
            )
            .sort((a, b) => b.date.localeCompare(a.date))
        : [],
    [records, internal, filters.category, month, deferredQuery],
  );
  const count = internal ? operations.length : items.length;
  const searching = deferredQuery.trim();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    id: string;
    text: string;
    error?: boolean;
  } | null>(null);
  const mounted = useRef(true);
  // Remarca na montagem: o StrictMode desmonta e remonta os efeitos.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // O aviso de sucesso some sozinho; o de falha fica até outra ação.
  useEffect(() => {
    if (!notice || notice.error) return;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const toggleEdit = (id: string) => {
    setNotice(null);
    setEditingId((current) => (current === id ? null : id));
  };
  /** Aplica a edição e anuncia o resultado só após confirmar a gravação. */
  const runEdit = (id: string) => (command: RecordCommand) => {
    const error = run(command);
    if (!error)
      void (whenSaved?.() ?? Promise.resolve<SaveOutcome>('saved')).then(
        (outcome) => {
          if (!mounted.current) return;
          setNotice(
            outcome === 'saved'
              ? { id, text: 'Movimentação atualizada com sucesso.' }
              : { id, text: saveErrorMessages[outcome], error: true },
          );
        },
      );
    return error;
  };
  /** Repetir: nova movimentação com os dados de origem e a data de hoje. */
  const repeat = (item: MoneyMovement) =>
    onEdit({
      id: null,
      kind: item.kind,
      prefill: {
        description: item.description,
        amountCents: item.amountCents,
        category: item.category,
        ...(item.essential !== undefined ? { essential: item.essential } : {}),
      },
    });
  return (
    // Começa recolhido; o usuário abre quando quiser. Pesquisa, filtros e
    // paginação ficam neste componente e sobrevivem ao recolher/expandir.
    <Disclosure
      title="Histórico de movimentações"
      help={<FinanceHelp topic="history" />}
      className="panel record-section finance-history"
    >
      <div className="finance-search" role="search">
        <Field label="Pesquisar no histórico">
          <input
            type="search"
            name="movementSearch"
            placeholder="Buscar movimentações..."
            autoComplete="off"
            value={query}
            onChange={(event) => search(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && query) {
                event.preventDefault();
                search('');
              }
            }}
          />
        </Field>
        {query && (
          <button
            type="button"
            className="filter-button finance-search__clear"
            onClick={() => search('')}
            aria-label="Limpar pesquisa"
          >
            Limpar
          </button>
        )}
      </div>
      <div
        className="finance-filters finance-filters--compact"
        role="group"
        aria-label="Filtros de movimentações"
      >
        <div
          className="finance-segmented finance-segmented--four"
          role="group"
          aria-label="Tipo de movimentação do histórico"
        >
          {kindFilters.map((option) => (
            <button
              type="button"
              key={option.value}
              className={`filter-button${filters.kind === option.value ? ' active' : ''}`}
              aria-pressed={filters.kind === option.value}
              onClick={() => update({ kind: option.value })}
            >
              {option.label}
            </button>
          ))}
        </div>
        <Disclosure
          title="Filtros avançados"
          level={3}
          variant="text"
          className="finance-advanced-filters"
        >
          <Field label="Categoria">
            <CustomSelect
              label="Categoria"
              value={filters.category}
              onChange={(category) => update({ category })}
              options={[
                { value: ALL, label: 'Todas as categorias' },
                ...movementCategories(records.movements).map((category) => ({
                  value: category,
                  label: category,
                })),
              ]}
            />
          </Field>
        </Disclosure>
      </div>
      <p className="record-hint" aria-live="polite">
        {internal
          ? plural(count, 'movimento interno', 'movimentos internos')
          : plural(count, 'movimentação', 'movimentações')}{' '}
        em {displayMonth(month)}
        {filters.category !== ALL ? ` · categoria ${filters.category}` : ''}
        {searching ? ` · pesquisa “${searching}”` : ''}.
      </p>
      {internal && (
        <p className="record-hint">
          Movimentos internos: edite ou exclua pela aba Investimentos.
        </p>
      )}
      <ul className="record-list">
        {internal
          ? operations.slice(0, limit).map((item) => (
              <li key={item.id}>
                <div>
                  <strong>
                    {item.kind === 'contribution'
                      ? `Aporte em ${item.name}`
                      : `Retirada de ${item.name}`}
                  </strong>
                  <p>
                    {displayDate(item.date)} ·{' '}
                    {item.kind === 'contribution'
                      ? 'Saída da Carteira'
                      : 'Entrada na Carteira'}{' '}
                    · {money(item.amountCents)}
                  </p>
                </div>
              </li>
            ))
          : items.slice(0, limit).map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.description}</strong>
                  <p>
                    {displayDate(item.date)} · {item.category} ·{' '}
                    {item.kind === 'income' ? 'Receita' : 'Despesa'} ·{' '}
                    {money(item.amountCents)}
                    {item.recurrence ? ' · Recorrente' : ''}
                  </p>
                </div>
                <div className="record-actions">
                  <button
                    type="button"
                    onClick={() => repeat(item)}
                    aria-label={`Repetir ${item.description}`}
                  >
                    Repetir
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleEdit(item.id)}
                    aria-label={`Editar ${item.description}`}
                    aria-expanded={editingId === item.id}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onDelete({
                        title: 'Excluir movimentação',
                        description: `${item.description} · ${displayDate(item.date)} · ${money(item.amountCents)}. A exclusão recalcula saldos, resultado mensal, orçamento e progresso.${item.recurrence ? ' A ocorrência da recorrência volta a ficar pendente.' : ''}`,
                        confirm: 'Confirmar exclusão',
                        run: () => run({ type: 'deleteMovement', id: item.id }),
                      })
                    }
                    aria-label={`Excluir ${item.description}`}
                  >
                    Excluir
                  </button>
                </div>
                {editingId === item.id && (
                  <div className="finance-history__edit">
                    <MovementForm
                      records={records}
                      today={today}
                      draft={{ id: item.id, kind: item.kind }}
                      run={runEdit(item.id)}
                      onClose={() => setEditingId(null)}
                    />
                  </div>
                )}
                {notice?.id === item.id &&
                  (notice.error ? (
                    <p
                      className="record-error finance-history__notice"
                      role="alert"
                    >
                      {notice.text}
                    </p>
                  ) : (
                    <p
                      className="finance-history__notice finance-history__notice--saved"
                      role="status"
                    >
                      <Icon name="check" size={16} />
                      {notice.text}
                    </p>
                  ))}
              </li>
            ))}
      </ul>
      {!count && (
        <Empty>
          {searching
            ? `Nenhuma movimentação encontrada para “${searching}” com os filtros selecionados.`
            : internal
              ? 'Nenhum aporte ou retirada vinculado à Carteira neste mês.'
              : records.movements.some((item) =>
                    item.date.startsWith(`${month}-`),
                  )
                ? 'Nenhuma movimentação com os filtros selecionados.'
                : 'Nenhuma movimentação neste mês. Use “Adicionar receita” ou “Adicionar despesa”.'}
        </Empty>
      )}
      {count > limit && (
        <button
          type="button"
          className="filter-button finance-more"
          onClick={() => setPage({ month, limit: limit + HISTORY_PAGE_SIZE })}
        >
          Mostrar mais movimentações
        </button>
      )}
    </Disclosure>
  );
}

function displayMonth(month: string) {
  const [year, value] = month.split('-');
  return `${value}/${year}`;
}
