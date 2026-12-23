/**
 * iOS Apple Health (HealthKit) Steps Adapter — PREPARED, NOT YET WIRED.
 *
 * This file compiles cleanly in TypeScript strict mode with NO new native modules.
 * It is NOT executed on Android. To enable Apple Health on iOS, follow:
 *   docs/IOS_STEPS_SETUP.md
 */

import { Linking } from 'react-native';
import {
  type HealthStepsAvailability,
  type HealthStepsPermissionResult,
  type HealthStepsReadResult,
  type PlatformHealthStepsAdapter,
} from './healthSteps.types';

/**
 * Shape of the native Apple HealthKit bridge once `@kingstinct/react-native-healthkit`
 * (or `react-native-health`) is installed in a future iOS native build.
 */
export interface AppleHealthKitBridge {
  isHealthDataAvailable: () => Promise<boolean>;
  requestAuthorization: (readTypes: readonly string[]) => Promise<boolean>;
  queryDailyStepStatistics: (options: {
    startDate: Date;
    endDate: Date;
  }) => Promise<Array<{ day: string; steps: number }>>;
}

export function createIosHealthKitAdapter(
  bridge: AppleHealthKitBridge | null = null,
): PlatformHealthStepsAdapter {
  async function getAvailability(): Promise<HealthStepsAvailability> {
    if (!bridge) {
      return {
        source: 'healthkit',
        available: false,
        builtInOs: true,
        status: 'unavailable',
        message:
          'Apple Health sync is prepared and waiting for the iOS native build. You can enter steps manually for now.',
      };
    }

    try {
      const available = await bridge.isHealthDataAvailable();
      return {
        source: 'healthkit',
        available,
        builtInOs: true,
        status: available ? 'ready' : 'unavailable',
        message: available
          ? 'Apple Health is available on this iPhone.'
          : 'Apple Health is not available on this device.',
      };
    } catch {
      return {
        source: 'healthkit',
        available: false,
        builtInOs: true,
        status: 'error',
        message: 'Could not check Apple Health availability.',
      };
    }
  }

  async function hasStepsPermission(): Promise<boolean> {
    // Note: Apple HealthKit intentionally hides read-permission denial from apps for privacy.
    return bridge !== null;
  }

  async function requestStepsPermission(): Promise<HealthStepsPermissionResult> {
    if (!bridge) {
      return {
        granted: false,
        status: 'unavailable',
        message: 'Apple Health native module is not installed yet (see docs/IOS_STEPS_SETUP.md).',
      };
    }
    try {
      const ok = await bridge.requestAuthorization(['HKQuantityTypeIdentifierStepCount']);
      return {
        granted: ok,
        status: ok ? 'ready' : 'permission_denied',
        message: ok
          ? 'Apple Health permission requested.'
          : 'Could not open Apple Health permission prompt.',
      };
    } catch {
      return {
        granted: false,
        status: 'error',
        message: 'Could not request Apple Health permission.',
      };
    }
  }

  async function readDailyStepsAggregate(options: {
    daysCount: number;
    referenceDate?: Date;
  }): Promise<HealthStepsReadResult> {
    const syncedAtIso = new Date().toISOString();
    if (!bridge) {
      return {
        source: 'healthkit',
        status: 'unavailable',
        days: [],
        message: 'Apple Health sync is not enabled in this build yet.',
        syncedAtIso,
      };
    }

    try {
      const endDate = options.referenceDate ?? new Date();
      const startDate = new Date(endDate);
      startDate.setDate(startDate.getDate() - Math.max(0, options.daysCount - 1));
      startDate.setHours(0, 0, 0, 0);
      // Uses cumulativeSum statistics collection query per local day to avoid double counting
      const days = await bridge.queryDailyStepStatistics({ startDate, endDate });
      return {
        source: 'healthkit',
        status: days.length > 0 ? 'ready' : 'no_data',
        days: days.filter((d) => Number.isFinite(d.steps) && d.steps > 0),
        message:
          days.length > 0
            ? `Synced ${days.length} day${days.length === 1 ? '' : 's'} from Apple Health.`
            : 'No step data found in Apple Health.',
        syncedAtIso,
      };
    } catch {
      return {
        source: 'healthkit',
        status: 'error',
        days: [],
        message: 'Could not read steps from Apple Health.',
        syncedAtIso,
      };
    }
  }

  async function openSettings(): Promise<void> {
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
  createIosHealthKitAdapter(null);
