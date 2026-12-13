import { WeekGoalChart } from '@/components/energy-guide/weekly-guide-charts';
import type { GuidePage } from '@/components/energy-guide/energy-guide-carousel';
import { BAD_DAY_INDEX, WEEKDAY_NAMES, type WeeklyExample } from '@/lib/energy-guide/weekly-example';
import { formatSignedKcal } from '@/lib/format-kcal';

/**
 * The two pages of "Il grafico della settimana": how the chart reads — a week
 * where the days are all close to their share of the goal, adding up to the
 * weekly goal — and what happens when one day goes far off: nothing, because
 * the total of the week is what counts. Both weeks are built on the person's
 * own weekly goal and add up to it exactly.
 */
export function buildWeeklyPages(example: WeeklyExample): GuidePage[] {
  const bad = example.rough[BAD_DAY_INDEX];
  return [
    {
      id: 'week-chart',
      title: 'Come leggere il grafico',
      body: () =>
        `Ogni barra è un giorno (calorie assunte meno bruciate), con il bilancio scritto sopra: più è piena, più il giorno si è spostato. In alto il totale della settimana: contano i 7 giorni insieme, il tuo obiettivo è ${formatSignedKcal(example.weeklyGoalKcal)} kcal a settimana.`,
      chart: (_day, play) => (
        <WeekGoalChart example={example} days={example.calm} play={play} />
      ),
    },
    {
      id: 'week-bad-day',
      title: 'Se sgarri un giorno, non fa niente',
      body: () =>
        `${WEEKDAY_NAMES[BAD_DAY_INDEX]} (in arancione) è andato molto fuori obiettivo (${formatSignedKcal(bad)} kcal): non è un problema. Nei giorni dopo riequilibri un po’ alla volta, senza saltare i pasti, e la settimana arriva comunque al suo obiettivo.`,
      chart: (_day, play) => (
        <WeekGoalChart example={example} days={example.rough} play={play} accent={[BAD_DAY_INDEX]} />
      ),
    },
  ];
}
