import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { RunRecord } from "../storage/types";
import { runsRepo } from "../storage/runsRepo";
import { useAppStore } from "./store";
import { drillStatuses, useDrillStatuses } from "./useDrillStatuses";

const now = new Date(2026, 8, 1, 10).getTime();
const reaction = (score: number, timestamp = now): RunRecord => ({
  drillId: "reaction", variant: "default", score, timestamp,
  unit: "ms", higherIsBetter: false, breakdown: { fastest: score },
});

afterEach(async () => {
  vi.restoreAllMocks();
  useAppStore.setState(useAppStore.getInitialState());
  await runsRepo.clearAll();
});

describe("Home and Faculties", () => {
  it("match results even when including today's run would change the verdict", async () => {
    const { recordRun } = useAppStore.getState();
    for (const score of [200, 300, 400, 260]) {
      expect(await recordRun(reaction(score))).toBe(true);
    }
    const verdict = useAppStore.getState().lastVerdict;
    expect(verdict).toMatchObject({ status: "ready", verdict: { kind: "above", baseline: 300 } });
    const history = await runsRepo.all();
    const row = drillStatuses(history, now).find((r) => r.id === "reaction");
    expect(row?.status).toEqual({ kind: "ready", today: "above", baseline: 300 });
    const tomorrow = drillStatuses(history, now + 86400000).find((r) => r.id === "reaction");
    expect(tomorrow?.status).toEqual({ kind: "ready", today: null, baseline: 280 });
  });

  it("uses only the newest eligible variant and skips battery or future data", () => {
    const nback = { ...reaction(90), drillId: "nback", higherIsBetter: true, unit: "%" } as const;
    const row = drillStatuses([
      { ...nback, variant: "2-back" },
      { ...nback, variant: "3-back", score: 80 },
      { ...nback, variant: "battery" },
      { ...nback, variant: "2-back", timestamp: now + 1000 },
    ], now).find((r) => r.id === "nback");
    expect(row).toMatchObject({ variant: "3-back", todayValue: 80, last10: [80] });
  });

  it("loads all six games even with local storage blocked", async () => {
    vi.spyOn(runsRepo, "all").mockRejectedValueOnce(new Error("Blocked"));
    const { result } = renderHook(() => useDrillStatuses());
    await waitFor(() => expect(result.current).toHaveLength(6));
    expect(useAppStore.getState().historyUnavailable).toBe(true);
    document.dispatchEvent(new Event("visibilitychange"));
    await waitFor(() => expect(useAppStore.getState().historyUnavailable).toBe(false));
  });

  it("does not report a saved result if IndexedDB rejects a write", async () => {
    vi.spyOn(runsRepo, "add").mockRejectedValueOnce(new Error("Quota"));
    expect(await useAppStore.getState().recordRun(reaction(310))).toBe(false);
    expect(useAppStore.getState().lastVerdict?.status).toBe("unsaved");
    expect(await runsRepo.all()).toEqual([]);
  });

  it("serializes concurrent saves so the latest verdict uses each earlier run", async () => {
    const { recordRun } = useAppStore.getState();
    await Promise.all([200, 300, 400, 260].map((n) => recordRun(reaction(n))));
    expect(useAppStore.getState().lastVerdict).toMatchObject({
      status: "ready", score: 260, verdict: { baseline: 300, kind: "above" },
    });
  });
});

it("keeps earlier history available when a new write fails", async () => {
  await runsRepo.add(reaction(250, Date.now() - 1000));
  vi.spyOn(runsRepo, "add").mockRejectedValueOnce(new Error("Quota"));
  expect(await useAppStore.getState().recordRun(reaction(310))).toBe(false);
  const { result } = renderHook(() => useDrillStatuses());
  await waitFor(() => expect(result.current?.find((r) => r.id === "reaction")?.last10).toEqual([250]));
  expect(useAppStore.getState().historyUnavailable).toBe(false);
  expect(useAppStore.getState().storageUnavailable).toBe(true);
});
