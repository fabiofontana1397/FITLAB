import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { tr } from '@/lib/i18n';
import type { TrainingPlan } from '@/lib/planning/types';

import type { NotificationPreferences } from './web-push';

// Native reminders (iOS/Android app). The web app gets the same reminders as web push from the
// dispatch-notifications Edge Function; the native app has no push server, so it schedules them on the device as
// local notifications, with the same texts and times. Local notifications need no APNs key and no push entitlement
// (app.json: expo-notifications with enableRemoteNotifications false). The web build resolves to
// local-reminders.web.ts.

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export const nativeRemindersSupported = true;

export async function remindersPermissionGranted(): Promise<boolean> {
  const settings = await Notifications.getPermissionsAsync();
  return settings.granted;
}

/** Asks for the permission; resolves true when reminders can be shown. */
export async function requestRemindersPermission(): Promise<boolean> {
  if (await remindersPermissionGranted()) return true;
  const result = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  return result.granted;
}

function clock(value: string): { hour: number; minute: number } | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? { hour: Number(match[1]), minute: Number(match[2]) } : null;
}

/** Weekday as iOS/Android count it: 1 = Sunday … 7 = Saturday. */
function weekly(weekday: number, hour: number, minute: number): Notifications.NotificationTriggerInput {
  return Platform.OS === 'ios'
    ? { type: Notifications.SchedulableTriggerInputTypes.CALENDAR, weekday, hour, minute, repeats: true }
    : { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday, hour, minute };
}

/** Training days of the month in progress, Monday = 0 (the plan's weeklySplit order), as the server does it. */
function trainingWeekdays(plan: TrainingPlan | null): number[] {
  if (!plan?.months?.length) return [];
  const elapsedDays = Math.floor((Date.now() - new Date(plan.generatedAt).getTime()) / 86_400_000);
  if (elapsedDays < 0) return [];
  const monthIndex = Math.min(Math.max(1, Math.floor(elapsedDays / 30) + 1), plan.durationMonths);
  const month = plan.months.find((item) => item.monthIndex === monthIndex) ?? plan.months[plan.months.length - 1];
  return (month?.weeklySplit ?? []).flatMap((day, index) => (day && day.type !== 'rest' ? [index] : []));
}

/**
 * Replaces every scheduled FitLab reminder with the ones the preferences ask for. Safe to call often (app start,
 * plan change, saved preferences): it always starts from a clean slate. Does nothing without the permission.
 */
export async function syncLocalReminders(preferences: NotificationPreferences, trainingPlan: TrainingPlan | null): Promise<void> {
  if (!(await remindersPermissionGranted())) return;
  await Notifications.cancelAllScheduledNotificationsAsync();

  const jobs: { title: string; body: string; url: string; trigger: Notifications.NotificationTriggerInput }[] = [];

  if (preferences.meal_enabled) {
    const meals = [
      [preferences.breakfast_time, 'Promemoria colazione', 'È il momento di dare un’occhiata alla colazione prevista nel tuo piano.'],
      [preferences.lunch_time, 'Promemoria pranzo', 'La pausa pranzo è un buon momento per seguire il tuo piano FitLab.'],
      [preferences.dinner_time, 'Promemoria cena', 'Dai un’occhiata alla cena prevista nel tuo piano FitLab.'],
    ] as const;
    for (const [time, title, body] of meals) {
      const at = clock(time);
      if (at) jobs.push({ title, body, url: '/nutrition', trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...at } });
    }
  }

  const trainingAt = clock(preferences.training_time);
  if (preferences.training_enabled && trainingAt) {
    for (const mondayIndex of trainingWeekdays(trainingPlan)) {
      jobs.push({
        title: 'Allenamento FitLab',
        body: 'La sessione di oggi ti aspetta. Apri il programma e parti con calma.',
        url: '/training',
        trigger: weekly(((mondayIndex + 1) % 7) + 1, trainingAt.hour, trainingAt.minute),
      });
    }
  }

  if (preferences.weekly_enabled) {
    jobs.push({
      title: 'La tua settimana FitLab',
      body: 'Il riepilogo settimanale è pronto: guarda i progressi e scegli il prossimo piccolo passo.',
      url: '/weekly-summary',
      trigger: weekly(1, 19, 0),
    });
  }

  if (preferences.monthly_enabled && trainingPlan) {
    // The check-in falls every 30 days from the plan's start: schedule the next one as a single date, the next sync
    // (every time the app opens) schedules the one after.
    const start = new Date(trainingPlan.generatedAt).getTime();
    const elapsed = Math.max(0, Math.floor((Date.now() - start) / 86_400_000));
    const next = new Date(start + (Math.floor(elapsed / 30) + 1) * 30 * 86_400_000);
    next.setHours(10, 0, 0, 0);
    if (next.getTime() > Date.now()) {
      jobs.push({
        title: 'Check-in FitLab',
        body: 'Raccontaci com’è andato il mese: useremo i tuoi dati per ricalibrare il prossimo piano.',
        url: '/monthly-checkin',
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: next },
      });
    }
  }

  for (const job of jobs) {
    await Notifications.scheduleNotificationAsync({
      content: { title: tr(job.title), body: tr(job.body), data: { url: job.url } },
      trigger: job.trigger,
    });
  }
}

export async function cancelLocalReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/** Opens the page a tapped reminder points to (also when the tap launched the app). Returns the unsubscribe. */
export function onReminderTap(open: (url: string) => void): () => void {
  const handle = (response: Notifications.NotificationResponse | null) => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const url = response.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/')) open(url);
  };
  Notifications.getLastNotificationResponseAsync().then((response) => {
    handle(response);
    if (response) Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
  });
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}
