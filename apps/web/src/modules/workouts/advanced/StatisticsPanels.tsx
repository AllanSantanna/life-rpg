import { useState } from 'react';
import type { TrainingPeriod } from './calculations';
import { MuscleMap } from './MuscleMap';
import type { AdvancedWorkoutState } from './types';
/**
 * Aba Mapa muscular. Evolução e Volume ficam em `MyProgress` (Meu
 * Progresso) e os Recordes em `StrengthRecords`, com os mesmos cálculos.
 */
export function StatisticsPanels({
  state,
  today,
}: {
  state: AdvancedWorkoutState;
  today: string;
}) {
  const [period, setPeriod] = useState<TrainingPeriod>('month');
  return (
    <div className="strength-stack">
      <MuscleMap
        sessions={state.sessions}
        today={today}
        period={period}
        onPeriodChange={setPeriod}
      />
    </div>
  );
}
