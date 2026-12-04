import { useId, useRef, useState, type ChangeEvent } from 'react';
import { ActionButton } from '../../../shared/components/ActionButton';
import {
  ContextHelp,
  HelpHeading,
} from '../../../shared/components/ContextHelp';
import { plural } from '../../../shared/lib/plural';
import { readFileText } from '../../../shared/lib/readFileText';
import { displayDate } from '../../records/dates';
import type { RecordCommand } from '../../records/types';
import { formatDistance } from './calculations';
import {
  readStravaActivities,
  STRAVA_CSV_MAX_BYTES,
  StravaCsvError,
  type StravaReading,
} from './stravaCsv';
import type { CardioSession } from './types';

type Step =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'error'; message: string }
  | { kind: 'preview'; fileName: string; reading: StravaReading }
  | { kind: 'done'; count: number };

/** O que ficou de fora do arquivo, em frases curtas. */
function leftOut(reading: StravaReading) {
  const parts = [
    reading.treadmill &&
      plural(reading.treadmill, 'corrida na esteira', 'corridas na esteira'),
    reading.others &&
      `${plural(reading.others, 'outra atividade', 'outras atividades')}${
        reading.otherTypes.length ? ` (${reading.otherTypes.join(', ')})` : ''
      }`,
    reading.duplicates &&
      plural(reading.duplicates, 'já importada', 'já importadas'),
    reading.invalid &&
      plural(reading.invalid, 'sem dados válidos', 'sem dados válidos'),
  ];
  return parts.filter(Boolean).join(' · ') || 'Nada';
}

/**
 * Janela “Importar do Strava” (dentro de `FormDialog`): explica, no “?”, como
 * exportar o arquivo da conta, lê o `activities.csv` só no navegador e mostra
 * uma prévia das corridas de rua novas antes de gravar. A confirmação grava
 * tudo num único comando (`importCardioSessions`) e marca os dias como
 * treinados; nada é gravado antes dela.
 */
export function StravaImport({
  sessions,
  today,
  run,
  onClose,
}: {
  sessions: readonly CardioSession[];
  today: string;
  run: (command: RecordCommand) => string | null;
  onClose: () => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Permite escolher o mesmo arquivo de novo.
    event.target.value = '';
    if (!file) return;
    if (file.size > STRAVA_CSV_MAX_BYTES) {
      setStep({
        kind: 'error',
        message:
          'O arquivo é grande demais para ser o activities.csv. Nada foi gravado.',
      });
      return;
    }
    setStep({ kind: 'reading' });
    try {
      const reading = readStravaActivities(
        await readFileText(file),
        sessions,
        today,
      );
      setStep({ kind: 'preview', fileName: file.name, reading });
    } catch (error) {
      setStep({
        kind: 'error',
        message: `${
          error instanceof StravaCsvError
            ? error.message
            : 'Não foi possível ler o arquivo escolhido.'
        } Nada foi gravado.`,
      });
    }
  }
  function confirm(runs: CardioSession[]) {
    const error = run({ type: 'importCardioSessions', values: runs });
    setStep(
      error
        ? { kind: 'error', message: `${error} Nada foi gravado.` }
        : { kind: 'done', count: runs.length },
    );
  }
  const preview = step.kind === 'preview' ? step : null;
  const runs = preview?.reading.runs ?? [];
  return (
    <section
      className="panel record-form strava-import"
      aria-labelledby={`${id}-title`}
    >
      <HelpHeading
        id={`${id}-title`}
        title="Importar do Strava"
        help={
          <ContextHelp
            title="Como exportar do Strava"
            label="Passo a passo para exportar do Strava"
          >
            <ol>
              <li>
                No site do Strava, no computador, abra{' '}
                <strong>Configurações › Minha conta</strong>.
              </li>
              <li>
                Em <strong>Baixar ou excluir sua conta</strong>, toque em{' '}
                <strong>Começar</strong> e em{' '}
                <strong>Solicitar seu arquivo</strong> (não exclua a conta).
              </li>
              <li>
                Baixe o .zip pelo link que chega por e-mail (pode levar algumas
                horas).
              </li>
              <li>
                Descompacte e localize <strong>activities.csv</strong>.
              </li>
              <li>
                Volte aqui e toque em <strong>Escolher activities.csv</strong>.
              </li>
            </ol>
            <p>
              Os menus podem mudar no Strava. Só corridas de rua são importadas.
            </p>
          </ContextHelp>
        }
      />
      <p className="record-hint">
        Traga suas corridas de rua do arquivo <strong>activities.csv</strong>,
        exportado da sua conta. Toque no “?” para ver o passo a passo.
      </p>
      <p className="record-hint">
        O arquivo é lido só neste navegador. Rotas, localização e frequência
        cardíaca não são guardadas.
      </p>
      {step.kind === 'done' ? (
        <>
          <p className="record-feedback" role="status">
            {plural(
              step.count,
              'corrida de rua importada',
              'corridas de rua importadas',
            )}
            . Os dias foram marcados como treinados.
          </p>
          <div className="record-actions">
            <button type="button" className="record-primary" onClick={onClose}>
              Concluir
            </button>
          </div>
        </>
      ) : (
        <>
          {!runs.length && (
            <div className="strava-import__file">
              <ActionButton
                icon="download"
                disabled={step.kind === 'reading'}
                onClick={() => input.current?.click()}
              >
                Escolher activities.csv
              </ActionButton>
              <input
                ref={input}
                type="file"
                accept=".csv,text/csv"
                className="strava-import__input"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => void choose(event)}
              />
            </div>
          )}
          {step.kind === 'reading' && (
            <p className="record-hint" role="status">
              Lendo o arquivo…
            </p>
          )}
          {step.kind === 'error' && (
            <p className="record-error" role="alert">
              {step.message}
            </p>
          )}
          {preview && (
            <div
              className="strava-import__preview"
              role="group"
              aria-labelledby={`${id}-preview`}
            >
              <h3 id={`${id}-preview`}>Prévia da importação</h3>
              <p className="record-hint">{preview.fileName}</p>
              <dl className="strava-import__summary">
                <div>
                  <dt>Corridas de rua</dt>
                  <dd>
                    {runs.length
                      ? plural(runs.length, 'nova', 'novas')
                      : 'Nenhuma nova'}
                  </dd>
                </div>
                {runs.length > 0 && (
                  <>
                    <div>
                      <dt>Distância</dt>
                      <dd>
                        {formatDistance(
                          runs.reduce(
                            (total, item) => total + item.distanceMeters,
                            0,
                          ),
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Período</dt>
                      <dd>
                        {displayDate(runs[0]!.date)} a{' '}
                        {displayDate(runs[runs.length - 1]!.date)}
                      </dd>
                    </div>
                  </>
                )}
                <div>
                  <dt>Ficam de fora</dt>
                  <dd>{leftOut(preview.reading)}</dd>
                </div>
              </dl>
              <p className="record-hint" role="status">
                {runs.length
                  ? 'Confira e confirme. Os dias das corridas serão marcados como treinados.'
                  : 'Nenhuma corrida de rua nova neste arquivo. Nada foi gravado.'}
              </p>
            </div>
          )}
          <div className="record-actions">
            {runs.length > 0 && (
              <button
                type="button"
                className="record-primary"
                onClick={() => confirm(runs)}
              >
                Importar {plural(runs.length, 'corrida', 'corridas')}
              </button>
            )}
            <button type="button" className="filter-button" onClick={onClose}>
              Cancelar
            </button>
          </div>
        </>
      )}
    </section>
  );
}
