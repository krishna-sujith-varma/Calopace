import { Platform } from 'react-native';

export type HealthPlatformSource = 'health_connect' | 'healthkit' | 'unavailable';

export interface HealthStepStatus {
  platform: HealthPlatformSource;
  available: boolean;
  stepsToday: number;
}

/**
 * Platform-adaptive health step reader.
 * - Android: uses react-native-health-connect (when native module is present).
 * - iOS: keeps HealthKit interface compiling cleanly until iOS HealthKit native build wiring (Batch 3B).
 */
export async function getHealthStepStatus(): Promise<HealthStepStatus> {
  if (Platform.OS === 'android') {
    try {
      const hc = await import('react-native-health-connect');
      const status = await hc.getSdkStatus();
      const available = status === hc.SdkAvailabilityStatus.SDK_AVAILABLE;
      if (!available) {
        return { platform: 'health_connect', available: false, stepsToday: 0 };
      }
      const initialized = await hc.initialize();
      if (!initialized) {
        return { platform: 'health_connect', available: false, stepsToday: 0 };
      }
      return { platform: 'health_connect', available: true, stepsToday: 0 };
    } catch {
      return { platform: 'health_connect', available: false, stepsToday: 0 };
    }
  }

  if (Platform.OS === 'ios') {
    // Apple HealthKit compilation path preserved for iOS builds.
    return { platform: 'healthkit', available: false, stepsToday: 0 };
  }

  return { platform: 'unavailable', available: false, stepsToday: 0 };
}
