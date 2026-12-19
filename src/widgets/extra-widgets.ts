import type { CalorieWidgetProps } from '@/widgets/calorie-widget-types';

type TimelineWidget = { updateTimeline(entries: { date: Date; props: CalorieWidgetProps }[]): void };

/**
 * The other FitLab widgets (Assunte e bruciate, Calorie e macro, Allenamento di oggi, Prossimo pasto) exist only on
 * iOS (extra-widgets.ios.ts): elsewhere there is nothing to update.
 */
export const EXTRA_WIDGETS: TimelineWidget[] = [];
