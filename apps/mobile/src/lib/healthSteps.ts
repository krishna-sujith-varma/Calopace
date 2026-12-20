import type {
  HealthStepsAvailability,
  HealthStepsPermissionResult,
  HealthStepsReadResult,
  PlatformHealthStepsAdapter,
} from './healthSteps.types';

export * from './healthSteps.types';

/** Default fallback adapter (web / non-mobile test environment). */
export const platformHealthStepsAdapter: PlatformHealthStepsAdapter = {
  async getAvailability(): Promise<HealthStepsAvailability> {
    return {
      source: 'unavailable',
      available: false,
      builtInOs: false,
      status: 'unavailable',
      message: 'Automatic step sync is available on Android with Health Connect.',
    };
  },
  async hasStepsPermission(): Promise<boolean> {
    return false;
  },
  async requestStepsPermission(): Promise<HealthStepsPermissionResult> {
    return {
      granted: false,
      status: 'unavailable',
      message: 'Automatic step sync is available on Android with Health Connect.',
    };
  },
  async readDailyStepsAggregate(): Promise<HealthStepsReadResult> {
    return {
      source: 'unavailable',
      status: 'unavailable',
      days: [],
      message: 'Automatic step sync is available on Android with Health Connect.',
      syncedAtIso: new Date().toISOString(),
    };
  },
  async openSettings(): Promise<void> {
    // No-op on web/default fallback
  },
};
