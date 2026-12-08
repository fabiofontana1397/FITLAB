/**
 * What the "Calorie di oggi" Home Screen widget shows. Every value is computed in the app (the widget runtime can't
 * reach app state or run the energy model) and handed over already formatted, so the widget only lays it out.
 */
export type CalorieWidgetMacro = {
  /** "P" / "C" / "G". */
  short: string;
  /** "Proteine" / "Carboidrati" / "Grassi". */
  label: string;
  eaten: number;
  target: number;
};

export type CalorieWidgetProps = {
  /**
   * - `off`: switched off in Impostazioni (or signed out) — the widget asks to switch it on.
   * - `missing`: no meal yet today — grey ring, "Nessun pasto".
   * - `ok`: a balance to read.
   */
  state: 'off' | 'missing' | 'ok';
  /** The balance, signed and formatted ("-320", "+150", "—"). */
  value: string;
  /** The day's goal, signed and formatted ("-500 kcal"). */
  goal: string;
  /** The short state under the number ("Obiettivo raggiunto", "In surplus"…), the same as Home's chip. */
  badge: string;
  tone: 'good' | 'warn' | 'neutral';
  /** Index of the enlarged strip (where the day is on the ring), or -1 when there is nothing to read. */
  marker: number;
  /** One colour per strip (hex), surplus end first: the same scale as Home's semi-ring, for each scheme. */
  stripsLight: string[];
  stripsDark: string[];
  macros: CalorieWidgetMacro[];
  /**
   * What the other widget styles (Scriptable's Parameter) read. Optional: the native widget and older snapshots
   * don't carry them.
   */
  kcal?: CalorieWidgetKcal;
  workout?: CalorieWidgetWorkout;
  meal?: CalorieWidgetMeal | null;
};

/** The day's energy: intake, burned and the intake goal (the day's plan target), in kcal. */
export type CalorieWidgetKcal = { eaten: number; burned: number; target: number };

/**
 * The day's session from the training plan ("Allenamento di oggi").
 * - `workout` / `cardio`: a session to start (`done` once every exercise is ticked);
 * - `rest`: a rest day (`detail` names the next session);
 * - `none`: no training plan yet.
 */
export type CalorieWidgetWorkout = {
  kind: 'workout' | 'cardio' | 'rest' | 'none';
  title: string;
  /** What the session is about ("Petto, spalle e tricipiti"), or empty. */
  focus: string;
  /** "6 esercizi · 55 min", "Domani: Petto e spalle"… */
  detail: string;
  /** The first exercises, with sets × reps ("4 × 8–10"). */
  exercises: { name: string; sets: string }[];
  /** Exercises beyond those listed. */
  more: number;
  done: boolean;
  /** The session's date (YYYY-MM-DD), for the link that opens it. */
  date: string;
};

/** The diet's next meal at that moment ("Prossimo pasto"): the first one whose time is still to come. */
export type CalorieWidgetMeal = {
  slot: string;
  label: string;
  time: string;
  /** 'domani' once the day's last meal is past: then it is tomorrow's first. */
  when: 'oggi' | 'domani';
  /** The dish ("Pasta al pomodoro, petto di pollo e zucchine"), or the meal's foods when it has no recipe. */
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fats: number;
  /** Site-relative path of the recipe's photo ("/images/meals/….webp"), or null. */
  image: string | null;
  hasRecipe: boolean;
  /** Something is already logged in that meal today. */
  tracked: boolean;
};

/** Strips on the widget's semi-ring (odd, so one sits on the goal). Home's has 27; the widget is smaller. */
export const WIDGET_STRIPS = 21;

export const CALORIE_WIDGET_OFF: CalorieWidgetProps = {
  state: 'off',
  value: '—',
  goal: '—',
  badge: '',
  tone: 'neutral',
  marker: -1,
  stripsLight: [],
  stripsDark: [],
  macros: [],
};
