import { useId, useRef, useState, type ChangeEvent } from 'react';
import { ActionButton } from '../../../shared/components/ActionButton';
import {
  ContextHelp,
  HelpHeading,
} from '../../../shared/components/ContextHelp';

/**
 * Janela “Importar do Strava” (dentro de `FormDialog`): explica, no “?”, como
 * exportar o arquivo da conta e permite escolher o `activities.csv`. Só
 * corridas de rua serão importadas, lidas apenas no navegador.
 *
 * Em desenvolvimento: a leitura do CSV aguarda a conferência das colunas de
 * um arquivo real; escolher o arquivo ainda não grava nada.
 */
export function StravaImport({ onClose }: { onClose: () => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  function choose(event: ChangeEvent<HTMLInputElement>) {
    setFileName(event.target.files?.[0]?.name ?? '');
    // Permite escolher o mesmo arquivo de novo.
    event.target.value = '';
  }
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
      <div className="strava-import__file">
        <ActionButton icon="download" onClick={() => input.current?.click()}>
          Escolher activities.csv
        </ActionButton>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          className="strava-import__input"
          tabIndex={-1}
          aria-hidden="true"
          onChange={choose}
        />
      </div>
      {fileName && (
        <p className="record-hint" role="status">
          Arquivo escolhido: <strong>{fileName}</strong>. A leitura das corridas
          ainda está em desenvolvimento; nada foi gravado.
        </p>
      )}
      <div className="record-actions">
        <button type="button" className="filter-button" onClick={onClose}>
          Cancelar
        </button>
      </div>
    </section>
  );
}
