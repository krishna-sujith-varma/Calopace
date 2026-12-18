import { Platform } from 'react-native';
import { normalizeReminderTimeOutsideQuietHours, type WeighInFrequency } from '@calopace/engine';
import { getSyncMeta, setSyncMeta } from './localDb';
import { getLocalDayString } from './syncTypes';

export type WeighInNotificationPermissionState = 'granted' | 'undetermined' | 'denied';

let lastWeighInNotificationId: string | null = null;
let testPermissionOverride: WeighInNotificationPermissionState | null = null;
let testScheduledCount = 0;

export function __setWeighInNotificationStatusForTest(
  status: WeighInNotificationPermissionState | null,
): void {
  testPermissionOverride = status;
  if (status === null) {
    testScheduledCount = 0;
  }
}

export function __getScheduledWeighInCountForTest(): number {
  return testScheduledCount;
}

function getNotificationsModule(): typeof import('expo-notifications') | null {
  if (Platform.OS === 'web' || process.env.JEST_WORKER_ID) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as typeof import('expo-notifications');
  } catch {
    return null;
  }
}

export async function checkWeighInNotificationStatus(): Promise<WeighInNotificationPermissionState> {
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

/**
 * In-context notification permission prompt for weigh-in reminders.
 * Strictly blocked (returns false without prompting) when weight targets are disabled
 * or eating-disorder / sensitive mode safeguards are active.
 */
export async function requestWeighInNotificationPermission(safety: {
  allowsWeightTargets: boolean;
  sensitiveMode: boolean;
  eatingDisorderHistory: boolean;
}): Promise<boolean> {
  if (!safety.allowsWeightTargets || safety.sensitiveMode || safety.eatingDisorderHistory) {
    return false;
  }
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

export async function cancelWeighInNotifications(): Promise<void> {
  testScheduledCount = 0;
  if (!lastWeighInNotificationId) return;
  try {
    const Notifications = getNotificationsModule();
    if (Notifications && typeof Notifications.cancelScheduledNotificationAsync === 'function') {
      await Notifications.cancelScheduledNotificationAsync(lastWeighInNotificationId).catch(
        () => {},
      );
    }
  } catch {
    // Ignore environments without notification runtime
  } finally {
    lastWeighInNotificationId = null;
  }
}

export interface ScheduleWeighInReminderParams {
  frequency: WeighInFrequency;
  weighInDay: number;
  weighInTime: string;
  reminderEnabled: boolean;
  allowsWeightTargets: boolean;
  sensitiveMode: boolean;
  eatingDisorderHistory: boolean;
}

/**
 * Schedules a local weigh-in reminder respecting quiet hours (22:00-07:00),
 * permission status, and strict safety blocks. Never schedules for 'when_remember'.
 */
export async function scheduleWeighInReminderIfPermitted(
  params: ScheduleWeighInReminderParams,
): Promise<boolean> {
  if (
    !params.reminderEnabled ||
    params.frequency === 'when_remember' ||
    !params.allowsWeightTargets ||
    params.sensitiveMode ||
    params.eatingDisorderHistory
  ) {
    await cancelWeighInNotifications();
    return false;
  }

  const perm = await checkWeighInNotificationStatus();
  if (perm !== 'granted') {
    return false;
  }

  const normalized = normalizeReminderTimeOutsideQuietHours(params.weighInTime);

  if (process.env.JEST_WORKER_ID) {
    testScheduledCount += 1;
    return true;
  }

  const Notifications = getNotificationsModule();
  if (!Notifications || typeof Notifications.scheduleNotificationAsync !== 'function') {
    return false;
  }

  try {
    await cancelWeighInNotifications();
    const trigger: import('expo-notifications').NotificationTriggerInput =
      params.frequency === 'daily'
        ? {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: normalized.hour,
            minute: normalized.minute,
          }
        : params.frequency === 'weekly'
          ? {
              type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
              weekday: (Math.max(0, Math.min(6, Math.round(params.weighInDay))) + 1) as
                1 | 2 | 3 | 4 | 5 | 6 | 7,
              hour: normalized.hour,
              minute: normalized.minute,
            }
          : {
              type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
              day: Math.max(1, Math.min(28, Math.round(params.weighInDay || 1))),
              hour: normalized.hour,
              minute: normalized.minute,
            };

    lastWeighInNotificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Quick weigh-in check',
        body: 'Step on the scale when you are ready.',
        sound: true,
      },
      trigger,
    });
    return true;
  } catch {
    return false;
  }
}

export async function snoozeWeighInReminder(
  userId: string,
  hours = 3,
  safety?: {
    allowsWeightTargets: boolean;
    sensitiveMode: boolean;
    eatingDisorderHistory: boolean;
  },
): Promise<string> {
  const untilIso = new Date(Date.now() + hours * 3_600_000).toISOString();
  await setSyncMeta(`weighin_snoozed_until_${userId}`, untilIso);
  if (
    safety &&
    safety.allowsWeightTargets &&
    !safety.sensitiveMode &&
    !safety.eatingDisorderHistory
  ) {
    const perm = await checkWeighInNotificationStatus();
    const Notifications = getNotificationsModule();
    if (
      perm === 'granted' &&
      Notifications &&
      typeof Notifications.scheduleNotificationAsync === 'function'
    ) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Weigh-in reminder',
          body: 'Log your weight whenever convenient.',
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: Math.max(60, Math.round(hours * 3600)),
          repeats: false,
        },
      }).catch(() => {});
    }
  }
  return untilIso;
}

export async function skipWeighInThisCycle(
  userId: string,
  localDate: string = getLocalDayString(),
): Promise<void> {
  await setSyncMeta(`weighin_skipped_date_${userId}`, localDate);
}

export async function getWeighInReminderLocalMeta(userId: string): Promise<{
  skippedForDate: string | null;
  snoozedUntilIso: string | null;
}> {
  const [skippedForDate, snoozedUntilIso] = await Promise.all([
    getSyncMeta(`weighin_skipped_date_${userId}`),
    getSyncMeta(`weighin_snoozed_until_${userId}`),
  ]);
  return {
    skippedForDate: skippedForDate || null,
    snoozedUntilIso: snoozedUntilIso || null,
  };
}
