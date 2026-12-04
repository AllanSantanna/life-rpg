import { useState } from 'react';
import { CustomSelect } from '../../../shared/components/CustomSelect';
import { CustomTimePicker } from '../../../shared/components/CustomTimePicker';
import { NumberStepper } from '../../../shared/components/NumberStepper';
import { durationSeconds, secondsToDuration } from '../../../shared/dates/time';
import { FieldError, formText, newId } from '../../records/form';
import { Actions, DateField, Field, RecordForm } from '../../records/RecordUI';
import type { RecordCommand } from '../../records/types';
import {
  distanceInputText,
  formatPace,
  formatSpeed,
  paceSecondsPerKm,
  parseDistanceKm,
  speedKmh,
} from './calculations';
import {
  RUN_EFFORT_MAX,
  RUN_EFFORT_MIN,
  runKindLabels,
  runKinds,
  type CardioSession,
  type RunKind,
} from './types';

/** Limite de horas do seletor de tempo (ultramaratonas incluídas). */
const RUN_MAX_HOURS = 99;
const NOTES_MAX = 2000;

/**
 * Registro ou correção de uma corrida. Distância e tempo bastam; ritmo e
 * velocidade aparecem enquanto a pessoa preenche e nunca são gravados.
 */
export function RunForm({
  session,
  today,
  run,
  onSaved,
  onCancel,
}: {
  session?: CardioSession | undefined;
  today: string;
  run: (command: RecordCommand) => string | null;
  onSaved?: () => void;
  onCancel?: (() => void) | undefined;
}) {
  const [distance, setDistance] = useState(
    session ? distanceInputText(session.distanceMeters) : '',
  );
  const [duration, setDuration] = useState(
    session ? secondsToDuration(session.durationSeconds, RUN_MAX_HOURS) : '',
  );
  const meters = parseDistanceKm(distance);
  const seconds = durationSeconds(duration);
  const preview =
    meters && seconds
      ? `Ritmo ${formatPace(paceSecondsPerKm({ distanceMeters: meters, durationSeconds: seconds }))} · ${formatSpeed(speedKmh({ distanceMeters: meters, durationSeconds: seconds }))}`
      : 'Informe distância e tempo para ver o ritmo.';
  return (
    <RecordForm
      title={session ? 'Corrigir corrida' : 'Registrar corrida'}
      onSubmit={(data) => {
        const distanceMeters = parseDistanceKm(formText(data, 'distance'));
        if (!distanceMeters)
          throw new FieldError(
            'distance',
            'Informe a distância em km, como 5 ou 5,2.',
          );
        const time = durationSeconds(duration);
        if (!time) return 'Escolha o tempo da corrida.';
        const value: CardioSession = {
          id: session?.id ?? newId(),
          date: formText(data, 'date'),
          modality: 'running',
          distanceMeters,
          durationSeconds: time,
        };
        const kind = formText(data, 'kind');
        if (kind) value.kind = kind as RunKind;
        const effort = formText(data, 'effort');
        if (effort) value.effort = Number(effort);
        const notes = formText(data, 'notes');
        if (notes) value.notes = notes;
        // Corrigir uma corrida importada mantém o vínculo com o Strava.
        if (session?.stravaId) value.stravaId = session.stravaId;
        const error = run({ type: 'saveCardioSession', value });
        if (!error) onSaved?.();
        return error;
      }}
    >
      <Field label="Distância (km)">
        <input
          name="distance"
          inputMode="decimal"
          autoComplete="off"
          required
          placeholder="Ex.: 5,2"
          value={distance}
          onChange={(event) => setDistance(event.target.value)}
        />
      </Field>
      <Field label="Tempo">
        <CustomTimePicker
          label="Tempo"
          mode="duration"
          withSeconds
          maxHours={RUN_MAX_HOURS}
          required
          value={duration}
          onChange={setDuration}
        />
      </Field>
      <p className="record-hint run-form__pace" aria-live="polite">
        {preview}
      </p>
      <DateField today={today} value={session?.date} />
      <Field label="Tipo (opcional)">
        <CustomSelect
          label="Tipo (opcional)"
          name="kind"
          defaultValue={session?.kind ?? ''}
          options={[
            { value: '', label: 'Não informado' },
            ...runKinds.map((kind) => ({
              value: kind,
              label: runKindLabels[kind],
            })),
          ]}
        />
      </Field>
      <Field label="Esforço percebido, de 1 a 10 (opcional)">
        <NumberStepper
          label="Esforço percebido"
          name="effort"
          min={RUN_EFFORT_MIN}
          max={RUN_EFFORT_MAX}
          placeholder="1 a 10"
          defaultValue={session?.effort}
        />
      </Field>
      <Field label="Observações (opcional)">
        <textarea
          className="run-notes"
          name="notes"
          maxLength={NOTES_MAX}
          defaultValue={session?.notes}
        />
      </Field>
      <p className="record-hint">
        A corrida marca o dia como treinado, como uma sessão de musculação.
      </p>
      <Actions
        submit={session ? 'Salvar corrida' : 'Adicionar corrida'}
        onCancel={onCancel}
        cancel="Cancelar"
      />
    </RecordForm>
  );
}
