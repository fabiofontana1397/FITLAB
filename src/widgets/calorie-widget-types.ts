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
