import { goalBandCopy } from '@/components/home/goal-band-copy';
import { goalStripColors } from '@/components/home/goal-strip-colors';
import { Colors } from '@/constants/theme';
import { goalBand, readBalance } from '@/domain/calorie-balance';
import { formatSignedKcal } from '@/lib/format-kcal';
import { WIDGET_STRIPS, type CalorieWidgetProps } from '@/widgets/calorie-widget-types';

type MacroGrams = { protein: number; carbs: number; fats: number };

/** "rgb(20,144,79)" → "#14904F": the widget runtime takes hex colours. */
function toHex(color: string): string {
  const m = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(color.replace(/\s/g, ''));
  if (!m) return color;
  return '#' + [m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/**
 * The widget's content for one moment of a day, read exactly as Home's "Calorie di oggi" card reads it: the same
 * balance (intake − burned), the same daily goal (weekly goal / 7), the same goal band, chip and strip colours.
 */
export function buildCalorieWidgetProps({
  eatenKcal,
  burnedKcal,
  dailyGoalKcal,
  plannedEatenKcal,
  dayComplete,
  eaten,
  targets,
}: {
  eatenKcal: number;
  burnedKcal: number;
  dailyGoalKcal: number;
  plannedEatenKcal: number;
  dayComplete: boolean;
  eaten: MacroGrams;
  targets: MacroGrams;
}): CalorieWidgetProps {
  const reading = readBalance({ eatenKcal, burnedKcal, goalKcal: dailyGoalKcal });
  const band = goalBand({ reading, eatenKcal, burnedKcal, plannedEatenKcal, dayComplete });
  const copy = goalBandCopy(band, { hasMeals: eatenKcal > 0, future: false });
  const missing = band.state === 'missing';
  const mid = (WIDGET_STRIPS - 1) / 2;
  const strips = (scheme: 'light' | 'dark') => goalStripColors(WIDGET_STRIPS, band, Colors[scheme], missing).map(toHex);

  return {
    state: missing ? 'missing' : 'ok',
    value: missing ? '—' : formatSignedKcal(reading.balanceKcal),
    goal: `${formatSignedKcal(dailyGoalKcal)} kcal`,
    badge: copy.badge,
    tone: copy.tone === 'mild' ? 'neutral' : copy.tone,
    marker: missing ? -1 : Math.round(band.position * mid) + mid,
    stripsLight: strips('light'),
    stripsDark: strips('dark'),
    macros: [
      { short: 'P', label: 'Proteine', eaten: eaten.protein, target: targets.protein },
      { short: 'C', label: 'Carboidrati', eaten: eaten.carbs, target: targets.carbs },
      { short: 'G', label: 'Grassi', eaten: eaten.fats, target: targets.fats },
    ],
  };
}
