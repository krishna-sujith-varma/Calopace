export type HealthStepsSource = 'health_connect' | 'healthkit' | 'unavailable';

export type HealthStepsStatusCode =
  | 'ready'
  | 'not_installed'
  | 'needs_update'
  | 'unavailable'
  | 'permission_required'
  | 'permission_denied'
  | 'permission_revoked'
  | 'no_data'
  | 'error';

export interface DailyAggregateStepItem {
  /** User's local calendar date key in YYYY-MM-DD */
  day: string;
  /** Aggregated daily step total (never a raw record sum) */
  steps: number;
}

export interface HealthStepsAvailability {
  source: HealthStepsSource;
  available: boolean;
  /** True on Android 14+ (API 34+) where Health Connect is built into the OS. */
  builtInOs: boolean;
  status: HealthStepsStatusCode;
  message: string;
}

export interface HealthStepsPermissionResult {
  granted: boolean;
  status: HealthStepsStatusCode;
  message: string;
}

export interface HealthStepsReadResult {
  source: HealthStepsSource;
  status: HealthStepsStatusCode;
  days: DailyAggregateStepItem[];
  message: string;
  syncedAtIso: string;
}

export interface PlatformHealthStepsAdapter {
  getAvailability: () => Promise<HealthStepsAvailability>;
  hasStepsPermission: () => Promise<boolean>;
  requestStepsPermission: () => Promise<HealthStepsPermissionResult>;
  readDailyStepsAggregate: (options: {
    daysCount: number;
    referenceDate?: Date;
    timeZone?: string;
  }) => Promise<HealthStepsReadResult>;
  openSettings: () => Promise<void>;
}

/**
 * Builds local-calendar start and end Date boundaries for a YYYY-MM-DD day key.
 * Uses local year/month/day constructor (never UTC midnight) so time zone changes
 * and late-night steps (23:50 / 00:10) stay on the user's true local calendar day.
 */
export function getLocalDayRangeBounds(dayKey: string): { start: Date; end: Date } {
  const parts = dayKey
    .slice(0, 10)
    .split('-')
    .map((n) => Number.parseInt(n, 10));
  const y = parts[0] || new Date().getFullYear();
  const m = (parts[1] || 1) - 1;
  const d = parts[2] || 1;
  const start = new Date(y, m, d, 0, 0, 0, 0);
  const end = new Date(y, m, d + 1, 0, 0, 0, 0);
  end.setMilliseconds(end.getMilliseconds() - 1);
  return { start, end };
}
