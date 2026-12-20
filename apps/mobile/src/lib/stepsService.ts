import { platformHealthStepsAdapter } from './healthSteps';
import type {
  HealthStepsAvailability,
  HealthStepsPermissionResult,
  HealthStepsStatusCode,
  PlatformHealthStepsAdapter,
} from './healthSteps.types';
import {
  saveBatchMeasuredStepsOffline,
  upsertDailyStepsOffline,
  type UpsertDailyStepsResult,
} from './syncEngine';

export interface StepsSyncOutcome {
  status: HealthStepsStatusCode;
  source: 'health_connect' | 'healthkit' | 'unavailable';
  syncedDays: number;
  message: string;
  lastSyncedAt: string | null;
}

export const HEALTH_CONNECT_ATTRIBUTION_LINE =
  'Steps come from the apps you allow in Health Connect (Google Fit, Samsung Health, Fitbit, Garmin, and others).';

export const WHY_ZERO_STEPS_HELP_ITEMS = [
  'Open Health Connect on your phone and confirm Calopace is allowed to read Steps.',
  'Check that your walking app or watch (Google Fit, Samsung Health, Fitbit, Garmin) is allowed to write Steps into Health Connect.',
  'Wait a few minutes after a walk — some apps sync to Health Connect in batches.',
  'Pull down on Today or Progress to refresh steps.',
] as const;

export function formatLastSyncedLabel(isoString: string | null): string {
  if (!isoString) return 'Not synced yet';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return 'Not synced yet';
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  const now = new Date();
  const sameDay =
    dt.getFullYear() === now.getFullYear() &&
    dt.getMonth() === now.getMonth() &&
    dt.getDate() === now.getDate();
  if (sameDay) return `Last synced ${hh}:${mm}`;
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `Last synced ${dt.getDate()} ${months[dt.getMonth()]} ${hh}:${mm}`;
}

export async function getStepsPlatformAvailability(
  adapter: PlatformHealthStepsAdapter = platformHealthStepsAdapter,
): Promise<HealthStepsAvailability> {
  return adapter.getAvailability();
}

export async function hasStepsReadPermission(
  adapter: PlatformHealthStepsAdapter = platformHealthStepsAdapter,
): Promise<boolean> {
  return adapter.hasStepsPermission();
}

export async function requestStepsAccess(
  adapter: PlatformHealthStepsAdapter = platformHealthStepsAdapter,
): Promise<HealthStepsPermissionResult> {
  return adapter.requestStepsPermission();
}

export async function openHealthStepsSettings(
  adapter: PlatformHealthStepsAdapter = platformHealthStepsAdapter,
): Promise<void> {
  return adapter.openSettings();
}

/**
 * Reads the last 30 local calendar days using the platform aggregate API and stores
 * strictly ONE row per day in `daily_activity` through the existing sync engine.
 */
export async function syncLast30DaysSteps(input: {
  userId: string;
  adapter?: PlatformHealthStepsAdapter;
  referenceDate?: Date;
  timeZone?: string;
}): Promise<StepsSyncOutcome> {
  const adapter = input.adapter ?? platformHealthStepsAdapter;
  const result = await adapter.readDailyStepsAggregate({
    daysCount: 30,
    referenceDate: input.referenceDate,
    timeZone: input.timeZone,
  });

  if (result.source === 'unavailable') {
    return {
      status: result.status,
      source: result.source,
      syncedDays: 0,
      message: result.message,
      lastSyncedAt: null,
    };
  }

  if (result.status !== 'ready') {
    return {
      status: result.status,
      source: result.source,
      syncedDays: 0,
      message: result.message,
      lastSyncedAt: result.status === 'no_data' ? result.syncedAtIso : null,
    };
  }

  const savedRows = await saveBatchMeasuredStepsOffline({
    userId: input.userId,
    days: result.days,
    source: result.source,
    syncedAtIso: result.syncedAtIso,
  });

  return {
    status: 'ready',
    source: result.source,
    syncedDays: savedRows.length,
    message: result.message,
    lastSyncedAt: result.syncedAtIso,
  };
}

/**
 * Saves a manual step entry labelled 'manual'.
 * Returns `{ needsConfirmation: true }` without writing when a measured value
 * already exists for that day and `allowOverwriteMeasured` is not true.
 */
export async function saveManualSteps(input: {
  userId: string;
  steps: number;
  day?: string;
  allowOverwriteMeasured?: boolean;
}): Promise<UpsertDailyStepsResult> {
  return upsertDailyStepsOffline({
    userId: input.userId,
    steps: input.steps,
    source: 'manual',
    day: input.day,
    allowOverwriteMeasured: input.allowOverwriteMeasured ?? false,
  });
}
