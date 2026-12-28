import type { DrillId } from "../engine/types";
import { db, type CortexDeckDB } from "./db";
import { createRunsRepo } from "./runsRepo";
import { createSettingsRepo } from "./settingsRepo";
import type { RunRecord } from "./types";
import { isBattery } from "./validation";

export interface BatteryStep {
  tag: string;
  phase: "pre" | "post";
  index: number;
}

export function nextStep(tag: string, ids: DrillId[], runs: RunRecord[]): BatteryStep | null {
  for (const phase of ["pre", "post"] as const) {
    const index = ids.findIndex((id) => !runs.some((r) => r.phase === phase && r.drillId === id));
    if (index !== -1) return { tag, phase, index };
  }
  return null;
}

/** Older sessions stored only a tag. Recover their original drill order from
 * the completed Before runs, even if the user has since edited Settings. */
export async function loadBattery(database: CortexDeckDB = db) {
  return database.transaction("rw", database.runs, database.settings, async () => {
    const settings = createSettingsRepo(database);
    const { activePrePost: active, batteryDrills } = await settings.get();
    if (!active) return { ids: batteryDrills, resume: null, runs: [] };
    const runs = await createRunsRepo(database).bySessionTag(active.tag);
    const before = runs.filter((r) => r.phase === "pre").map((r) => r.drillId);
    const ids = active.batteryDrills ?? (isBattery(before) ? before : batteryDrills);
    const resume = nextStep(active.tag, ids, runs);
    if (!resume || !runs.length) {
      // Legacy writes saved the run and cleared the marker in separate steps.
      // A crash in between must not lock the user out of starting a new session.
      await settings.set("activePrePost", null);
      return { ids: batteryDrills, resume: null, runs: [] };
    }
    return { ids, resume, runs };
  });
}

/** Persist a finished drill and the resume point together, never half of each.
 * Refuse stale updates if another tab has finished or discarded the session. */
export async function saveBatteryRun(
  run: RunRecord & { sessionTag: string; phase: "pre" | "post" },
  ids: DrillId[],
  database: CortexDeckDB = db,
) {
  return database.transaction("rw", database.runs, database.settings, async () => {
    const settings = createSettingsRepo(database);
    const { activePrePost: active } = await settings.get();
    const repo = createRunsRepo(database);
    const runs = await repo.bySessionTag(run.sessionTag);
    const step = nextStep(run.sessionTag, ids, runs);
    if ((active ? active.tag !== run.sessionTag : runs.length > 0) ||
        !step || step.phase !== run.phase || ids[step.index] !== run.drillId) {
      throw new Error("Session changed. Open Pre/Post again to see the latest saved drills.");
    }
    await repo.add(run);
    runs.push(run);
    const next = nextStep(run.sessionTag, ids, runs);
    await settings.set("activePrePost", next ? { tag: run.sessionTag, batteryDrills: ids } : null);
    return { next, runs };
  });
}

export async function discardBattery(tag: string, database: CortexDeckDB = db) {
  await database.transaction("rw", database.settings, async () => {
    const settings = createSettingsRepo(database);
    if ((await settings.get()).activePrePost?.tag === tag) {
      await settings.set("activePrePost", null);
    }
  });
}
