import { supabase } from '@/lib/supabase/client';
import type { CalorieWidgetProps } from '@/widgets/calorie-widget-types';

export type WidgetEntry = { date: Date; props: CalorieWidgetProps };

/**
 * Publishes the widget's timeline to Supabase (widget_snapshots), where the `widget` Edge Function serves it to
 * Scriptable — the widget for the web version, which can't ship a native one. Best effort: a failed upload is retried
 * at the next change and never surfaces in the app.
 */
export async function publishWidgetTimeline(userId: string, entries: WidgetEntry[]) {
  const { error } = await supabase.from('widget_snapshots').upsert(
    {
      user_id: userId,
      entries: entries.map((e) => ({ date: e.date.toISOString(), props: e.props })),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  if (error) throw error;
}

/** Whether the account's widget is on (its published timeline isn't the "switched off" one). */
export async function isWidgetOnForAccount(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('widget_snapshots').select('entries').eq('user_id', userId).maybeSingle();
  if (error || !data) return false;
  const first = Array.isArray(data.entries) ? (data.entries[0] as { props?: { state?: string } } | undefined) : undefined;
  return !!first && first.props?.state !== 'off';
}

/** The secret link Scriptable reads the widget from (created with the first upload). */
export async function fetchWidgetLink(userId: string): Promise<string | null> {
  const { data, error } = await supabase.from('widget_snapshots').select('token').eq('user_id', userId).maybeSingle();
  if (error || !data?.token) return null;
  return widgetLinkFor(data.token as string);
}

/** A new secret link: the old one stops working at once. */
export async function rotateWidgetLink(): Promise<string | null> {
  const { data, error } = await supabase.rpc('rotate_widget_token');
  if (error || !data) return null;
  return widgetLinkFor(data as string);
}

function widgetLinkFor(token: string) {
  return `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/widget?token=${token}`;
}
