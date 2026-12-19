import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getNotificationPreferences } from '@/lib/notifications/web-push';
import { cancelLocalReminders, nativeRemindersSupported, onReminderTap, syncLocalReminders } from '@/lib/notifications/local-reminders';
import { useAuthStore } from '@/store/auth-store';
import { usePlanStore } from '@/store/plan-store';

/**
 * Native app only: keeps the reminders scheduled on the device in step with the saved preferences and the training
 * plan (the days to train change with the month), every time the app comes to the foreground, and opens the page of a
 * tapped reminder. Mounted once at the root; renders nothing. On the web reminders are web push, so it does nothing.
 */
export function ReminderSync() {
  const userId = useAuthStore((state) => state.user?.id);
  const trainingPlan = usePlanStore((state) => state.trainingPlan);

  useEffect(() => {
    if (!nativeRemindersSupported) return;
    return onReminderTap((url) => router.push(url as Href));
  }, []);

  useEffect(() => {
    if (!nativeRemindersSupported) return;
    // Signed out: no reminders for an account that is no longer on this phone.
    if (!userId) {
      cancelLocalReminders().catch(() => undefined);
      return;
    }
    const sync = () => {
      getNotificationPreferences(userId)
        .then((preferences) => syncLocalReminders(preferences, trainingPlan))
        .catch(() => undefined);
    };
    sync();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => subscription.remove();
  }, [userId, trainingPlan]);

  return null;
}
