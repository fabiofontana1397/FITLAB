// Official SDK via Deno's npm: specifier support — the low-friction,
// typed, robust option (vs. esm.sh's extra CDN-resolution risk or hand-
// rolling retries/error types over raw fetch).
import Anthropic from 'npm:@anthropic-ai/sdk@^0.68';

export function createAnthropicClient(): Anthropic {
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) throw new Error('Missing ANTHROPIC_API_KEY');
  return new Anthropic({ apiKey });
}

// Orchestrator needs real judgment (delegation decisions + multi-domain
// synthesis) and is called only 1-2x per turn — worth Sonnet's quality.
// Specialists are narrow, mechanical, data-grounded answers from a
// provided context slice — a good fit for Haiku's lower cost/latency.
// (Verify exact current model-id strings before deploying — these were
// current at plan time.)
export const ORCHESTRATOR_MODEL = 'claude-sonnet-5';
export const SPECIALIST_MODEL = 'claude-haiku-4-5';
export const INSIGHTS_MODEL = 'claude-sonnet-5';
// Plan strategy: structured JSON from a fixed schema, grounded in the retrieved
// guides, and cached per similar profile — Haiku is enough and ~10x cheaper.
export const STRATEGY_MODEL = 'claude-haiku-4-5';
// Vision analysis of progress photos: low-frequency, on-demand, and quality
// (not cost) is what matters for a comment the user actually reads.
export const PHOTO_ANALYSIS_MODEL = 'claude-sonnet-5';
// Reading a workout card or a diet from a photo/PDF: the cheapest model with vision and structured outputs
// (about $0.001 per scan, ~20x less than Sonnet). It runs only when the person picks a file.
export const WORKOUT_CARD_MODEL = 'claude-haiku-5-5';
// Calories and macros from a photo of a meal: the same cheap vision model, with the FitLab catalogue cached in the
// system prompt. Runs only when the person takes a photo of their plate.
export const MEAL_PHOTO_MODEL = WORKOUT_CARD_MODEL;
