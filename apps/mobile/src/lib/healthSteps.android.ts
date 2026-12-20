import { Linking, Platform } from 'react-native';
import { buildLocalDayWindow, toLocalDayKey } from '@calopace/engine';
import {
  getLocalDayRangeBounds,
  type DailyAggregateStepItem,
  type HealthStepsAvailability,
  type HealthStepsPermissionResult,
  type HealthStepsReadResult,
  type PlatformHealthStepsAdapter,
} from './healthSteps.types';

const HEALTH_CONNECT_PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata';

function getAndroidApiLevel(): number {
  if (typeof Platform.Version === 'number') return Platform.Version;
  const parsed = Number.parseInt(String(Platform.Version ?? '0'), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function isStepsReadPermission(perm: { accessType?: string; recordType?: string }): boolean {
  return perm.accessType === 'read' && perm.recordType === 'Steps';
}

export interface HealthConnectSdkLike {
  SdkAvailabilityStatus: {
    SDK_AVAILABLE: number;
    SDK_UNAVAILABLE: number;
    SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED: number;
  };
  getSdkStatus: () => Promise<number>;
  initialize: () => Promise<boolean>;
  getGrantedPermissions: () => Promise<Array<{ accessType?: string; recordType?: string }>>;
  requestPermission: (
    permissions: Array<{ accessType: 'read'; recordType: 'Steps' }>,
  ) => Promise<Array<{ accessType?: string; recordType?: string }>>;
  aggregateRecord: (req: {
    recordType: 'Steps';
    timeRangeFilter: {
      operator: 'between';
      startTime: string;
      endTime: string;
    };
  }) => Promise<{ COUNT_TOTAL?: number }>;
  openHealthConnectSettings?: () => Promise<void> | void;
}

async function loadHealthConnectSdk(): Promise<HealthConnectSdkLike | null> {
  try {
    const mod = await import('react-native-health-connect');
    return mod as unknown as HealthConnectSdkLike;
  } catch {
    return null;
  }
}

/**
 * Pure testable factory for Android Health Connect adapter.
 * Uses the AGGREGATE API (`aggregateRecord`) per local calendar day — NEVER `readRecords`,
 * so a phone + watch recording the same walk are deduplicated by Health Connect and never double-counted.
 */
export function createAndroidHealthConnectAdapter(
  sdkLoader: () => Promise<HealthConnectSdkLike | null> = loadHealthConnectSdk,
  apiLevel: number = getAndroidApiLevel(),
): PlatformHealthStepsAdapter {
  const builtInOs = apiLevel >= 34;

  async function getAvailability(): Promise<HealthStepsAvailability> {
    const hc = await sdkLoader();
    if (!hc) {
      return {
        source: 'health_connect',
        available: false,
        builtInOs,
        status: 'unavailable',
        message: 'Health Connect is not available on this device.',
      };
    }

    try {
      const sdkStatus = await hc.getSdkStatus();
      if (sdkStatus === hc.SdkAvailabilityStatus.SDK_AVAILABLE) {
        const initialized = await hc.initialize();
        if (!initialized) {
          return {
            source: 'health_connect',
            available: false,
            builtInOs,
            status: 'unavailable',
            message: 'Could not start Health Connect right now. Try again in a moment.',
          };
        }
        return {
          source: 'health_connect',
          available: true,
          builtInOs,
          status: 'ready',
          message: builtInOs
            ? 'Health Connect is built in on your phone.'
            : 'Health Connect is installed and ready.',
        };
      }

      if (sdkStatus === hc.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
        return {
          source: 'health_connect',
          available: false,
          builtInOs,
          status: builtInOs ? 'needs_update' : 'not_installed',
          message: builtInOs
            ? 'Health Connect needs an update before steps can sync.'
            : 'Install Health Connect from the Play Store to sync daily steps (Android 13 and older).',
        };
      }

      return {
        source: 'health_connect',
        available: false,
        builtInOs,
        status: 'unavailable',
        message:
          'Health Connect is not available on this phone. You can still enter steps manually.',
      };
    } catch {
      return {
        source: 'health_connect',
        available: false,
        builtInOs,
        status: 'error',
        message: 'Could not check Health Connect status right now.',
      };
    }
  }

  async function hasStepsPermission(): Promise<boolean> {
    const hc = await sdkLoader();
    if (!hc) return false;
    try {
      const initialized = await hc.initialize();
      if (!initialized) return false;
      const granted = await hc.getGrantedPermissions();
      return granted.some(isStepsReadPermission);
    } catch {
      return false;
    }
  }

  async function requestStepsPermission(): Promise<HealthStepsPermissionResult> {
    const availability = await getAvailability();
    if (!availability.available) {
      return {
        granted: false,
        status: availability.status,
        message: availability.message,
      };
    }

    const hc = await sdkLoader();
    if (!hc) {
      return {
        granted: false,
        status: 'unavailable',
        message: 'Health Connect is not available on this device.',
      };
    }

    try {
      const granted = await hc.requestPermission([{ accessType: 'read', recordType: 'Steps' }]);
      const ok = granted.some(isStepsReadPermission);
      if (!ok) {
        return {
          granted: false,
          status: 'permission_denied',
          message:
            'Steps permission was denied. You can allow it anytime in Health Connect settings or enter steps manually.',
        };
      }
      return {
        granted: true,
        status: 'ready',
        message: 'Connected to Health Connect.',
      };
    } catch {
      return {
        granted: false,
        status: 'permission_denied',
        message: 'Could not request Health Connect permission. Try again or enter steps manually.',
      };
    }
  }

  async function readDailyStepsAggregate(options: {
    daysCount: number;
    referenceDate?: Date;
    timeZone?: string;
  }): Promise<HealthStepsReadResult> {
    const syncedAtIso = new Date().toISOString();
    const availability = await getAvailability();
    if (!availability.available) {
      return {
        source: 'health_connect',
        status: availability.status,
        days: [],
        message: availability.message,
        syncedAtIso,
      };
    }

    const hc = await sdkLoader();
    if (!hc) {
      return {
        source: 'health_connect',
        status: 'unavailable',
        days: [],
        message: 'Health Connect is unavailable.',
        syncedAtIso,
      };
    }

    const granted = await hasStepsPermission();
    if (!granted) {
      return {
        source: 'health_connect',
        status: 'permission_revoked',
        days: [],
        message:
          'Steps access is turned off in Health Connect. Re-enable permission to sync automatically.',
        syncedAtIso,
      };
    }

    const refDate = options.referenceDate ?? new Date();
    const todayKey = toLocalDayKey(refDate, options.timeZone);
    const dayKeys = buildLocalDayWindow(todayKey, Math.max(1, Math.min(30, options.daysCount)));
    const days: DailyAggregateStepItem[] = [];

    try {
      for (const dayKey of dayKeys) {
        const { start, end } = getLocalDayRangeBounds(dayKey);
        const agg = await hc.aggregateRecord({
          recordType: 'Steps',
          timeRangeFilter: {
            operator: 'between',
            startTime: start.toISOString(),
            endTime: end.toISOString(),
          },
        });
        const countTotal = agg?.COUNT_TOTAL;
        const steps =
          typeof countTotal === 'number' && Number.isFinite(countTotal) && countTotal >= 0
            ? Math.round(countTotal)
            : 0;
        if (steps > 0) {
          days.push({ day: dayKey, steps });
        }
      }

      if (days.length === 0) {
        return {
          source: 'health_connect',
          status: 'no_data',
          days: [],
          message:
            'No step data found yet in Health Connect for the last 30 days. Check which apps are allowed to share steps.',
          syncedAtIso,
        };
      }

      return {
        source: 'health_connect',
        status: 'ready',
        days,
        message: `Synced ${days.length} day${days.length === 1 ? '' : 's'} from Health Connect.`,
        syncedAtIso,
      };
    } catch {
      return {
        source: 'health_connect',
        status: 'error',
        days: [],
        message: 'Could not read steps from Health Connect. Check permissions and try again.',
        syncedAtIso,
      };
    }
  }

  async function openSettings(): Promise<void> {
    const availability = await getAvailability();
    if (availability.status === 'not_installed' || availability.status === 'needs_update') {
      await Linking.openURL(HEALTH_CONNECT_PLAY_STORE_URL).catch(() => {});
      return;
    }
    const hc = await sdkLoader();
    if (hc && typeof hc.openHealthConnectSettings === 'function') {
      try {
        await hc.openHealthConnectSettings();
        return;
      } catch {
        // Fallback below
      }
    }
    await Linking.openSettings().catch(() => {});
  }

  return {
    getAvailability,
    hasStepsPermission,
    requestStepsPermission,
    readDailyStepsAggregate,
    openSettings,
  };
}

export const platformHealthStepsAdapter: PlatformHealthStepsAdapter =
  createAndroidHealthConnectAdapter();
