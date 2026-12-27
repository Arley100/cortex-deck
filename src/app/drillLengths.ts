import { GONOGO_DEFAULTS as go } from "../drills/gonogo/score";
import { MATHSPRINT_DEFAULTS } from "../drills/mathsprint/score";
import { NBACK_DEFAULTS as memory } from "../drills/nback/score";
import { REACTION_DEFAULTS } from "../drills/reaction/score";
import { STROOP_DEFAULTS } from "../drills/stroop/score";
import type { DrillId } from "../engine/types";

export const resetSeconds = Math.round(go.trials * (go.windowMs + go.blankMs) / 1000);

export const lengths: Record<DrillId, string> = {
  nback: Math.round(memory.trials * (memory.isiMs + memory.flashMs) / 1000) + "s",
  stroop: STROOP_DEFAULTS.seconds + "s",
  sequence: "Variable",
  mathsprint: MATHSPRINT_DEFAULTS.seconds + "s",
  reaction: REACTION_DEFAULTS.trials + " trials",
  gonogo: resetSeconds + "s",
};
