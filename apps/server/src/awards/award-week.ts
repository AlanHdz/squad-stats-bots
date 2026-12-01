
const OFFSET_MS = -6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
export const WEEK_MS = 7 * DAY_MS;

export function weekStartOf(date: Date): Date {
  const local = new Date(date.getTime() + OFFSET_MS);
  const daysSinceMonday = (local.getUTCDay() + 6) % 7;
  const localMidnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  return new Date(localMidnight - daysSinceMonday * DAY_MS - OFFSET_MS);
}

export function weekEndOf(weekStart: Date) : Date {
  return new Date(weekStart.getTime() + WEEK_MS);
}

export function previousWeekStart(now: Date) : Date {
  return new Date(weekStartOf(now).getTime() - WEEK_MS);
}