import KcalWidget from '@/widgets/kcal-widget.ios';
import MacroWidget from '@/widgets/macro-widget.ios';
import MealWidget from '@/widgets/meal-widget.ios';
import WorkoutWidget from '@/widgets/workout-widget.ios';

/** The FitLab widgets besides "Calorie di oggi": they all read the same timeline (see widget-sync.tsx). */
export const EXTRA_WIDGETS = [KcalWidget, MacroWidget, WorkoutWidget, MealWidget];
