import type { TrainingPlan } from '@/lib/planning/types';

import type { NotificationPreferences } from './web-push';

// Web build: reminders arrive as web push from the dispatch-notifications Edge Function (see web-push.ts), so the
// device schedules nothing. Same exports as local-reminders.ts.

export const nativeRemindersSupported = false;

export async function remindersPermissionGranted(): Promise<boolean> {
  return false;
}

export async function requestRemindersPermission(): Promise<boolean> {
  return false;
}

export async function syncLocalReminders(_preferences: NotificationPreferences, _trainingPlan: TrainingPlan | null): Promise<void> {}

export async function cancelLocalReminders(): Promise<void> {}

export function onReminderTap(_open: (url: string) => void): () => void {
  return () => undefined;
}
