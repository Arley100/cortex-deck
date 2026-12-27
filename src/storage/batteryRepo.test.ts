import { afterEach, describe, expect, it } from "vitest";
import type { DrillId } from "../engine/types";
import { CortexDeckDB } from "./db";
import { discardBattery, loadBattery, saveBatteryRun } from "./batteryRepo";
import { createSettingsRepo } from "./settingsRepo";
import { exportBundle, importBundle, serializeBundle } from "./exportImport";

const db = new CortexDeckDB("battery-resume-test");
const settings = createSettingsRepo(db);
const ids: DrillId[] = ["nback", "reaction", "stroop"];
const run = (drillId: DrillId, phase: "pre" | "post") => ({
  drillId, phase, variant: "battery", sessionTag: "pp-1",
  timestamp: Date.now(), score: 20, breakdown: {},
  unit: drillId === "nback" ? "%" as const : drillId === "reaction" ? "ms" as const : "count" as const,
  higherIsBetter: drillId !== "reaction",
  batteryVariant: drillId === "nback" ? "3-back" : undefined,
});

afterEach(async () => {
  await db.delete();
  await db.open();
});

describe("Pre/Post persistence", () => {
  it("resumes interrupted halves in order, preserving the chosen battery and level", async () => {
    await saveBatteryRun(run("nback", "pre"), ids, db);
    await settings.set("batteryDrills", ["gonogo", "mathsprint", "reaction"]);
    expect(await loadBattery(db)).toMatchObject({ ids, resume: { phase: "pre", index: 1 } });
    await saveBatteryRun(run("reaction", "pre"), ids, db);
    await saveBatteryRun(run("stroop", "pre"), ids, db);
    const backup = serializeBundle(await exportBundle(db));
    await importBundle(backup, db);
    const pending = await loadBattery(db);
    expect(pending.resume).toEqual({ tag: "pp-1", phase: "post", index: 0 });
    expect(pending.runs[0]?.batteryVariant).toBe("3-back");
    await saveBatteryRun(run("nback", "post"), ids, db);
    expect((await loadBattery(db)).resume).toMatchObject({ phase: "post", index: 1 });
    await saveBatteryRun(run("reaction", "post"), ids, db);
    const last = await saveBatteryRun(run("stroop", "post"), ids, db);
    expect(last.runs).toHaveLength(6);
    expect(last.next).toBeNull();
    expect(await loadBattery(db)).toMatchObject({
      ids: ["gonogo", "mathsprint", "reaction"], resume: null,
    });
  });

  it("reconstructs the original drill order for legacy tag-only sessions", async () => {
    await db.runs.bulkAdd(ids.map((id) => run(id, "pre")));
    await settings.set("activePrePost", { tag: "pp-1" });
    expect(await loadBattery(db)).toMatchObject({ ids, resume: { phase: "post", index: 0 } });
  });

  it("unblocks a legacy session interrupted between the last save and clearing its marker", async () => {
    await db.runs.bulkAdd(ids.flatMap((id) => [run(id, "pre"), run(id, "post")]));
    await settings.set("activePrePost", { tag: "pp-1" });
    expect((await loadBattery(db)).resume).toBeNull();
    expect((await settings.get()).activePrePost).toBeNull();
    expect(await db.runs.count()).toBe(6);
  });

  it("rejects stale or duplicated saves without overwriting another tab's progress", async () => {
    await saveBatteryRun(run("nback", "pre"), ids, db);
    await expect(saveBatteryRun(run("nback", "pre"), ids, db)).rejects.toThrow();
    await discardBattery("different", db);
    expect((await loadBattery(db)).resume?.index).toBe(1);
    await discardBattery("pp-1", db);
    await expect(saveBatteryRun(run("reaction", "pre"), ids, db)).rejects.toThrow();
    expect((await loadBattery(db)).resume).toBeNull();
    expect(await db.runs.count()).toBe(1);
  });
});
