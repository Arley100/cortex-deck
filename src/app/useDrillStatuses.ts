import { useEffect, useState } from "react";
import { DRILLS } from "../drills/registry";
import type { DrillId, ScoreUnit } from "../engine/types";
import type { Accent } from "../components/accent";
import { baselineStatus, type BaselineStatus } from "../baseline/baseline";
import type { RunRecord } from "../storage/types";
import { runsRepo, startOfDay } from "../storage/runsRepo";
import { useAppStore } from "./store";

export interface DrillStatusRow {
  id: DrillId;
  name: string;
  faculty: string;
  accent: Accent;
  glyph: string;
  /** representative variant: the one most recently run, else the first */
  variant: string;
  status: BaselineStatus;
  todayValue: number | null;
  /** last 10 headline scores, oldest first, for the sparkline */
  last10: number[];
  unit: ScoreUnit | null;
  higherIsBetter: boolean;
}

/** Read all chips from one chronological snapshot. Skip battery variants and
 * future-dated records, including backups from a device with a fast clock. */
export function drillStatuses(runs: RunRecord[], now = Date.now()): DrillStatusRow[] {
  const day = startOfDay(now);
  return DRILLS.map((entry) => {
    const id = entry.definition.id;
    const eligible = runs.filter(
      (r) => r.timestamp <= now && r.drillId === id && entry.variantKeys.includes(r.variant),
    );
    const last = eligible.at(-1);
    const variant = last?.variant ?? entry.variantKeys[0]!;
    const values = eligible.filter((r) => r.variant === variant).map((r) => r.score);
    const todayValue = last && last.timestamp >= day ? last.score : null;
    const higherIsBetter = last?.higherIsBetter ?? id !== "reaction";
    return {
      id,
      name: entry.definition.name,
      faculty: entry.definition.faculty,
      accent: entry.accent,
      glyph: entry.glyph,
      variant,
      status: baselineStatus(values, todayValue, higherIsBetter),
      todayValue,
      last10: values.slice(-10),
      unit: last?.unit ?? null,
      higherIsBetter,
    };
  });
}

export function useDrillStatuses(): DrillStatusRow[] | null {
  const runsVersion = useAppStore((s) => s.runsVersion);
  const [rows, setRows] = useState<DrillStatusRow[] | null>(null);

  useEffect(() => {
    let request = 0;
    let timer: number;
    const refresh = async () => {
      const current = ++request;
      window.clearTimeout(timer);
      const tomorrow = new Date();
      tomorrow.setHours(24, 0, 0, 0);
      timer = window.setTimeout(refresh, tomorrow.getTime() - Date.now());
      try {
        const runs = await runsRepo.all();
        if (request !== current) return;
        useAppStore.setState({ historyUnavailable: false });
        setRows(drillStatuses(runs));
      } catch {
        if (request !== current) return;
        // Drills remain playable when IndexedDB is blocked.
        useAppStore.setState({ historyUnavailable: true });
        setRows(drillStatuses([]));
      }
    };
    const onVisibility = () => {
      if (!document.hidden) void refresh();
    };
    void refresh();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      request++;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [runsVersion]);

  return rows;
}
