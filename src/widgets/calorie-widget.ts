import type { CalorieWidgetProps } from '@/widgets/calorie-widget-types';

/**
 * Android and web have no FitLab widget: the same surface as calorie-widget.ios.tsx, doing nothing, so the sync
 * code needs no platform checks (and the web bundle never pulls in the SwiftUI components).
 */
const CalorieWidget = {
  updateSnapshot(_props: CalorieWidgetProps) {},
  updateTimeline(_entries: { date: Date; props: CalorieWidgetProps }[]) {},
  reload() {},
};

export default CalorieWidget;
