import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

export type RestNotificationPermissionState = 'granted' | 'undetermined' | 'denied';

let lastRestNotificationId: string | null = null;
let handlerConfigured = false;
let testPermissionOverride: RestNotificationPermissionState | null = null;

export function __setRestNotificationStatusForTest(
  status: RestNotificationPermissionState | null,
): void {
  testPermissionOverride = status;
}

function getNotificationsModule(): typeof import('expo-notifications') | null {
  if (Platform.OS === 'web' || process.env.JEST_WORKER_ID) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Notifications = require('expo-notifications') as typeof import('expo-notifications');
    if (!handlerConfigured && typeof Notifications?.setNotificationHandler === 'function') {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      handlerConfigured = true;
    }
    return Notifications;
  } catch {
    return null;
  }
}

export async function checkRestNotificationStatus(): Promise<RestNotificationPermissionState> {
  if (testPermissionOverride) return testPermissionOverride;
  if (Platform.OS === 'web') return 'denied';
  if (process.env.JEST_WORKER_ID) return 'undetermined';
  const Notifications = getNotificationsModule();
  if (!Notifications || typeof Notifications.getPermissionsAsync !== 'function') {
    return 'denied';
  }
  try {
    const perms = await Notifications.getPermissionsAsync();
    if (perms?.status === 'granted') return 'granted';
    if (perms?.status === 'denied' && perms?.canAskAgain === false) return 'denied';
    return 'undetermined';
  } catch {
    return 'denied';
  }
}

export async function requestRestNotificationPermission(): Promise<boolean> {
  if (testPermissionOverride) {
    return testPermissionOverride === 'granted';
  }
  const Notifications = getNotificationsModule();
  if (!Notifications || typeof Notifications.requestPermissionsAsync !== 'function') {
    return false;
  }
  try {
    const res = await Notifications.requestPermissionsAsync();
    return res?.status === 'granted';
  } catch {
    return false;
  }
}

/**
 * Plays an immediate foreground haptic + audio chime (when supported) upon rest completion.
 */
export async function playForegroundRestEndAlert(reduceMotion: boolean): Promise<void> {
  if (!reduceMotion) {
    try {
      await Promise.resolve(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    } catch {
      // ignore haptic failure in headless environments
    }
  }
  // Web / JS AudioContext gentle chime fallback
  try {
    const g = globalThis as unknown as {
      AudioContext?: new () => {
        createOscillator: () => {
          type: string;
          frequency: { value: number };
          connect: (dest: unknown) => void;
          start: () => void;
          stop: (when: number) => void;
        };
        createGain: () => {
          gain: { setValueAtTime: (v: number, t: number) => void };
          connect: (dest: unknown) => void;
        };
        destination: unknown;
        currentTime: number;
      };
    };
    if (typeof g.AudioContext === 'function') {
      const ctx = new g.AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.18);
    }
  } catch {
    // Ignore environments without Web Audio API
  }
}

/**
 * Schedules a local notification when the rest timer expires ONLY if
 * notification permission is already granted. Never prompts automatically.
 */
export async function scheduleRestEndNotificationIfPermitted(
  endsAtMs: number,
  exerciseName: string,
): Promise<boolean> {
  const Notifications = getNotificationsModule();
  if (
    !Notifications ||
    typeof Notifications.getPermissionsAsync !== 'function' ||
    typeof Notifications.scheduleNotificationAsync !== 'function'
  ) {
    return false;
  }
  const seconds = Math.max(1, Math.ceil((endsAtMs - Date.now()) / 1000));

  try {
    const perms = await Notifications.getPermissionsAsync();
    if (perms?.status !== 'granted') {
      return false;
    }

    if (
      lastRestNotificationId &&
      typeof Notifications.cancelScheduledNotificationAsync === 'function'
    ) {
      await Notifications.cancelScheduledNotificationAsync(lastRestNotificationId).catch(() => {});
      lastRestNotificationId = null;
    }

    lastRestNotificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Rest complete',
        body: `Ready for your next set of ${exerciseName}`,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
        repeats: false,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelRestNotification(): Promise<void> {
  if (!lastRestNotificationId) {
    return;
  }
  try {
    const Notifications = getNotificationsModule();
    if (Notifications && typeof Notifications.cancelScheduledNotificationAsync === 'function') {
      await Notifications.cancelScheduledNotificationAsync(lastRestNotificationId).catch(() => {});
    }
  } catch {
    // Ignore in environments without notification module
  } finally {
    lastRestNotificationId = null;
  }
}
