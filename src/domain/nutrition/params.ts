/**
 * Every tunable number of the adaptive nutrition engine, in one place (documented in docs/nutrition-engine.md).
 * Changing a value here changes the behaviour everywhere: no threshold is repeated elsewhere.
 */
export const NUTRITION_PARAMS = {
  weight: {
    /** A weigh-in further than this from its neighbours' median (kg, or share of body weight, the larger) is an anomaly. */
    anomalyKg: 1.0,
    anomalyShare: 0.015,
    /** Trend usable for safety decisions only (e.g. losing too fast). */
    limitedMinCount: 3,
    limitedMinSpanDays: 14,
    /** Representative trend: needed for any calorie change on a stall / slow progress (3+ weeks). */
    goodMinCount: 6,
    goodMinSpanDays: 21,
    /** |rate| under this share of body weight per week counts as "still". */
    stillShare: 0.001,
    /** Ratio measured / expected rate: below `plateauRatio` stall, below `slowRatio` slow, above `fastRatio` fast. */
    plateauRatio: 0.25,
    slowRatio: 0.6,
    fastRatio: 1.5,
    /** Losing more than this share of body weight per week is too fast whatever the plan. */
    maxLossShare: 0.01,
    /** Gaining is "too fast" only above this share per week as well (muscle gain is slow). */
    gainFastShare: 0.005,
    /** Maintenance: stable within max(this kg, this share) per week. */
    maintenanceBandKg: 0.2,
    maintenanceBandShare: 0.003,
  },
  adherence: {
    high: 0.75,
    low: 0.5,
    /** Self-rating (1–10) at or below this is low adherence on its own; at or above `selfTrusted` the logs can't make it low. */
    selfLow: 4,
    selfTrusted: 7,
    /** Weights of the score: the person's own answer counts most, the logs are partial by nature. */
    selfWeight: 0.6,
    intakeWeight: 0.2,
    skippedWeight: 0.2,
    /** Logged intake further than this from the target means the weight reflects what was eaten, not the plan. */
    intakeOffShare: 0.2,
    minTrackedDays: 10,
  },
  calories: {
    /** Largest single monthly step and largest cumulative correction on top of the model. */
    maxMonthlyStep: 150,
    maxTotalAdjustment: 500,
    /** Steps by situation (sign applied by goal direction). */
    stallStep: 150,
    slowStep: 100,
    fastStep: 100,
    driftStep: 100,
    /** A cut while hunger/energy/recovery are strained is reduced to this. */
    strainedCut: 50,
    /** After a change in the opposite direction last month, only this share of a new step is applied (no see-saw). */
    reversalShare: 0.5,
    /**
     * Muscle-gain phase. In a long surplus the body's expenditure rises (heavier body, more everyday movement,
     * harder sessions), so what was a surplus drifts to maintenance and the weight stalls: calories have to climb
     * month after month, typically from ~2,600 to ~3,500 kcal over 4–5 months for an 80 kg man. Every step still
     * follows the weight trend (stalled or slow), never a fixed schedule, and the ceiling below always applies.
     */
    bulkStallStep: 200,
    bulkSlowStep: 100,
    bulkMaxMonthlyStep: 200,
    bulkMaxTotalAdjustment: 1200,
  },
  safety: {
    /** Deficit never deeper than this share of the best expenditure estimate — the same limit as the first plan. */
    maxDeficitShare: 0.2,
    /** A step that the limits cut below this many kcal is not applied (a −5 kcal change means nothing to the person). Kept low: 20–50 kcal steps still add up when the metabolism adapts. */
    minUsefulStep: 20,
    /** Surplus never larger than this share of expenditure, nor than `maxSurplusKcal`. */
    maxSurplusShare: 0.15,
    maxSurplusKcal: 500,
    /**
     * Absolute ceiling of the daily target, per person: resting expenditure × 2.0, the physical activity level EFSA
     * uses for a "very active" lifestyle in its Dietary Reference Values for energy (EFSA Journal 2013;11(1):3005) —
     * unless the person's own modelled expenditure is already higher (heavy physical job), in which case the usual
     * surplus on that expenditure is the ceiling.
     */
    maxPal: 2.0,
    /** Individual floor: the larger of the sex floor and this share of the resting expenditure (BMR). */
    bmrFloorShare: 0.9,
    /** Fats never under this many g per kg nor under this share of calories. */
    minFatPerKg: 0.6,
    minFatShare: 0.2,
    /** Protein range in g per kg of reference weight. */
    minProteinPerKg: 1.2,
    maxProteinPerKg: 2.4,
    /** Protein never above this share of calories (leaves room for carbs on low-calorie plans). */
    maxProteinKcalShare: 0.3,
    /** Satiety profile: extra protein per kg (within the `maxProteinKcalShare` cap). */
    satietyProteinBonusPerKg: 0.2,
    minCarbsG: 100,
    /**
     * A target that drifts past a limit only because the energy model moved (new weight, new estimate) is
     * recalculated only beyond this share of expenditure. Decisions never use it: a cut can never go past
     * the limit itself.
     */
    driftToleranceShare: 0.02,
  },
  tdee: {
    /** Dynamic expenditure: only with this many tracked days, good weight data and high adherence. */
    minTrackedDays: 20,
    /** Share of the gap between observed and estimated expenditure taken each month. */
    blend: 0.5,
    /** The estimate never strays further than this share from the energy model… */
    maxOffsetShare: 0.15,
    /** …and moves by at most this share of the model in one month (gradual, even with striking data). */
    maxOffsetStepShare: 0.075,
    /** Muscle-gain phase: the observed expenditure really rises in a long surplus, so it may move further and faster. */
    bulkMaxOffsetShare: 0.35,
    bulkMaxOffsetStepShare: 0.1,
    kcalPerKg: 7700,
  },
  planning: {
    /** The generator brings each day within this share of its calorie target (practical portions). */
    dayKcalTolerance: 0.025,
    /** Flexible times: a window of ±this many minutes. */
    flexibleWindowMin: 60,
    /** Distribution "even": how far the slot shares move toward equal (0 = unchanged, 1 = all equal). */
    evenBlend: 0.5,
    /** Distribution "lighterMains": share taken off lunch and dinner, moved to breakfast and snacks. */
    lighterMainsShare: 0.15,
    /** Max times the same main protein food in the week's lunches and dinners (canned tuna: `maxTunaPerWeek`). */
    maxSameProteinPerWeek: 3,
    /** The same protein FOOD over all the week's meals (eggs at breakfast and as a secondo): beyond this it waits when an alternative exists. */
    maxSameProteinFoodPerWeek: 4,
    proteinFoodWeekCost: 30,
    /** Meals a week built on eggs (whole eggs or whites), over all slots, before they wait for an alternative. */
    maxEggMealsPerWeek: 4,
    eggWeekCost: 60,
    /** Breakfast/snack built on the protein family already eaten that day (two dairy snacks). */
    sameFamilySnackCost: 18,
    maxTunaPerWeek: 2,
    /** Share of dishes that may repeat last month's (above it the validator warns). */
    maxRepeatedDishShare: 0.5,
    /** Cost of a recipe eaten last month (×1) or the month before (×0.5): normal and "strong variety". */
    previousMonthCost: 110,
    previousMonthCostStrong: 120,
    /** Cost of the same lunch or dinner as the day before. */
    consecutiveDayCost: 40,
    /** Cost per extra use of a protein category in the week's main meals (beyond 2). */
    categoryRepeatCost: 4,
  },
  /**
   * Equivalence of a suggested alternative, by the food's role in the meal. `nutrientShare`: the role's nutrient
   * must stay within it (otherwise not offered). Equivalent when energy also stays within `kcalShare` (or within
   * `kcalAbs` kcal); otherwise it is offered as a compromise. `kcalWeight` weighs energy against the nutrient when
   * sizing the portion. `otherMacroAbs`: grams of difference on another macro worth mentioning.
   */
  substitution: {
    /** With no food within `nutrientShare`, the closest ones up to this share are still offered, as a compromise. */
    compromiseNutrientShare: 0.25,
    protein: { nutrientShare: 0.2, kcalShare: 0.25, kcalAbs: 40, kcalWeight: 0.3, otherMacroAbs: 5 },
    carb: { nutrientShare: 0.2, kcalShare: 0.15, kcalAbs: 40, kcalWeight: 1, otherMacroAbs: 5 },
    fat: { nutrientShare: 0.15, kcalShare: 0.2, kcalAbs: 30, kcalWeight: 0.5, otherMacroAbs: 4 },
  },
  /**
   * Macronutrient engine (day reconciliation, see diet-planner.reconcileDay): weights of the cost minimised by
   * single portion moves. Energy outside the band dominates; protein comes before carbohydrates and fats, and a
   * protein shortfall weighs more than an excess.
   */
  macros: { kcalWeight: 400, kcalCentreWeight: 20, proteinUnderWeight: 6, proteinOverWeight: 3, carbsWeight: 1, fatsWeight: 1.5, maxMoves: 60, minGain: 1e-4 },
  /**
   * Macro checks of the validator (V16). Daily: a deviation within `tol` is irrelevant; beyond `severe` it is a
   * significant daily deviation (WARNING); in between it is moderate (INFO, or WARNING when it repeats in the same
   * direction on `repeatedDays` days). Weekly: the week's average outside `week` is a WARNING. Fat share of energy
   * outside [minFatShare, maxFatShare] is a WARNING.
   */
  macroCheck: {
    day: { protein: { tol: 0.1, severe: 0.2 }, carbs: { tol: 0.15, severe: 0.3 }, fats: { tol: 0.15, severe: 0.3 } },
    week: { protein: 0.06, carbs: 0.08, fats: 0.1 },
    repeatedDays: 3,
    minFatShare: 0.2,
    maxFatShare: 0.4,
  },
  validation: {
    /** Day energy vs the day's target: warning beyond, blocker beyond. */
    dayWarnShare: 0.05,
    dayBlockShare: 0.08,
    /** Weekly average vs the month's target. */
    weekWarnShare: 0.02,
    weekBlockShare: 0.04,
    /**
     * Label energy vs energy derived from the macros (P×4 + C×4 + G×9 + fibre×2). The catalog is within 6% per
     * food (label rounding, specific factors); over a day the residual stays within ~2%. Beyond `macroWarnShare`
     * it is reported, beyond `macroBlockShare` the values are not trustworthy and the plan is not published.
     */
    macroWarnShare: 0.03,
    macroBlockShare: 0.06,
    /** Day macros vs the day's targets (carbohydrates are available carbs: fibre energy is counted apart). */
    proteinWarnShare: 0.1,
    carbsWarnShare: 0.15,
    fatsWarnShare: 0.15,
    /** A substitute's energy stays within this share of the item it replaces (the generator only offers those)… */
    substituteKcalShare: 0.25,
    /** …except a single closest swap, up to this share, when no equivalent exists (reported as a warning). */
    substituteFallbackShare: 0.4,
  },
} as const;
