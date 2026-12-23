import { Platform } from 'react-native';

export type HealthPlatformSource = 'health_connect' | 'healthkit' | 'unavailable';

export interface HealthStepStatus {
  platform: HealthPlatformSource;
  available: boolean;
  stepsToday: number;
  measuredActiveCaloriesToday: number | null;
}

/**
 * Platform-adaptive health step and active-calorie reader.
 * - Android: uses react-native-health-connect (when native module & permissions are present).
 * - iOS: keeps HealthKit interface compiling cleanly until iOS HealthKit native build wiring.
 * Returns null for measuredActiveCaloriesToday whenever unavailable so callers fall back
 * deterministically to distance/speed or Compendium MET formulas.
 */
export async function getHealthStepStatus(): Promise<HealthStepStatus> {
  if (Platform.OS === 'android') {
    try {
      const hc = await import('react-native-health-connect');
      const status = await hc.getSdkStatus();
      const available = status === hc.SdkAvailabilityStatus.SDK_AVAILABLE;
      if (!available) {
        return {
          platform: 'health_connect',
          available: false,
          stepsToday: 0,
          measuredActiveCaloriesToday: null,
        };
      }
      const initialized = await hc.initialize();
      if (!initialized) {
        return {
          platform: 'health_connect',
          available: false,
          stepsToday: 0,
          measuredActiveCaloriesToday: null,
        };
      }

      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const timeRangeFilter = {
        operator: 'between' as const,
        startTime: startOfDay.toISOString(),
        endTime: new Date().toISOString(),
      };

      let stepsToday = 0;
      let measuredActiveCaloriesToday: number | null = null;
      try {
        const stepsAgg = await hc.aggregateRecord({
          recordType: 'Steps',
          timeRangeFilter,
        });
        const countTotal = (stepsAgg as { COUNT_TOTAL?: number }).COUNT_TOTAL;
        if (typeof countTotal === 'number' && Number.isFinite(countTotal) && countTotal >= 0) {
          stepsToday = Math.round(countTotal);
        }
      } catch {
        // Steps permission not granted yet; stay non-blocking
      }

      try {
        const burnAgg = await hc.aggregateRecord({
          recordType: 'ActiveCaloriesBurned',
          timeRangeFilter,
        });
        const activeKcal = (burnAgg as { ACTIVE_CALORIES_TOTAL?: { inKilocalories?: number } })
          .ACTIVE_CALORIES_TOTAL?.inKilocalories;
        if (typeof activeKcal === 'number' && Number.isFinite(activeKcal) && activeKcal > 0) {
          measuredActiveCaloriesToday = Math.round(activeKcal);
        }
      } catch {
        // ActiveCaloriesBurned permission not granted yet; fall back cleanly to equations
      }

      return {
        platform: 'health_connect',
        available: true,
        stepsToday,
        measuredActiveCaloriesToday,
      };
    } catch {
      return {
        platform: 'health_connect',
        available: false,
        stepsToday: 0,
        measuredActiveCaloriesToday: null,
      };
    }
  }

  if (Platform.OS === 'ios') {
    return {
      platform: 'healthkit',
      available: false,
      stepsToday: 0,
      measuredActiveCaloriesToday: null,
    };
  }

  return {
    platform: 'unavailable',
    available: false,
    stepsToday: 0,
    measuredActiveCaloriesToday: null,
  };
}
