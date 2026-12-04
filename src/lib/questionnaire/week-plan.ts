/**
 * The questionnaire's week planner (answer `weekPlan`): for each weekday (0 = Monday) what the person does —
 * weights, a run, another sport — or nothing (rest). Stored as a flat list of "day:kind" strings so it stays a plain
 * answer ("0:gym", "0:running", "3:sport").
 */
export type WeekActivity = 'gym' | 'running' | 'sport';
export type WeekPlan = { gym: number[]; running: number[]; sport: number[] };

export const WEEK_ACTIVITIES: WeekActivity[] = ['gym', 'running', 'sport'];

export function parseWeekPlan(raw: unknown): WeekPlan | null {
  if (!Array.isArray(raw)) return null;
  const plan: WeekPlan = { gym: [], running: [], sport: [] };
  for (const item of raw) {
    const m = typeof item === 'string' ? item.match(/^([0-6]):(gym|running|sport)$/) : null;
    if (m) plan[m[2] as WeekActivity].push(Number(m[1]));
  }
  for (const k of WEEK_ACTIVITIES) plan[k] = [...new Set(plan[k])].sort((a, b) => a - b);
  return plan.gym.length + plan.running.length + plan.sport.length > 0 ? plan : null;
}

export function weekPlanHas(raw: unknown, day: number, kind: WeekActivity): boolean {
  return Array.isArray(raw) && raw.includes(`${day}:${kind}`);
}

export function toggleWeekPlan(raw: unknown, day: number, kind: WeekActivity): string[] {
  const list = Array.isArray(raw) ? (raw as string[]).filter((x) => typeof x === 'string') : [];
  const key = `${day}:${kind}`;
  return list.includes(key) ? list.filter((x) => x !== key) : [...list, key];
}
