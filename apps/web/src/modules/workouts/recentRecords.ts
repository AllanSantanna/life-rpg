import { shiftDate } from '../records/dates';

/** Recorde batido nos últimos 14 dias recebe o selo "Recente". */
export const RECENT_RECORD_DAYS = 14;

/** Data dentro dos últimos `RECENT_RECORD_DAYS` dias, incluindo hoje. */
export function isRecentRecord(date: string | undefined, today: string) {
  return (
    !!date &&
    date >= shiftDate(today, -(RECENT_RECORD_DAYS - 1)) &&
    date <= today
  );
}
