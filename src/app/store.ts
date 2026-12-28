import { create } from "zustand";
import type { DrillId, ScoreUnit } from "../engine/types";
import type { RunRecord } from "../storage/types";
import { db } from "../storage/db";
import { runsRepo } from "../storage/runsRepo";
import { settingsRepo, type SoundPrefs } from "../storage/settingsRepo";
import { classifyRun, type RunVerdict } from "../baseline/verdict";
import { sound } from "../audio/engine";

export type Screen =
  | { name: "home" }
  | { name: "drill"; id: DrillId; resetTask?: string }
  | { name: "focus"; task: string; pause?: boolean }
  | { name: "faculties" }
  | { name: "prepost" }
  | { name: "settings" };

/** verdict for the most recent recorded run; results screens read this */
export type LastVerdict =
  | { key: number; status: "pending" }
  | { key: number; status: "unsaved" }
  | { key: number; status: "ready"; verdict: RunVerdict; unit: ScoreUnit; score: number };

interface AppStore {
  screen: Screen;
  /** bumped after every data change so data hooks refetch */
  runsVersion: number;
  lastVerdict: LastVerdict | null;
  soundPrefs: SoundPrefs;
  replacingData: boolean;
  storageUnavailable: boolean;
  historyUnavailable: boolean;
  navigate: (screen: Screen) => void;
  bumpRuns: () => void;
  recordRun: (rec: RunRecord) => Promise<boolean>;
  loadSoundPrefs: () => Promise<void>;
  setSoundPref: (key: keyof SoundPrefs, on: boolean) => void;
}

let verdictSeq = 0;

export const useAppStore = create<AppStore>((set, get) => ({
  screen: { name: "home" },
  runsVersion: 0,
  lastVerdict: null,
  replacingData: false,
  storageUnavailable: false,
  historyUnavailable: false,
  soundPrefs: { sfx: true, ambient: false },
  navigate: (screen) => set({ screen }),
  bumpRuns: () => set((s) => ({ runsVersion: s.runsVersion + 1, lastVerdict: null, storageUnavailable: false })),
  recordRun: async (rec) => {
    // mark pending synchronously so a results screen never shows the
    // previous run's verdict while this one is computed
    const key = ++verdictSeq;
    set({ lastVerdict: { key, status: "pending" } });
    try {
      // Keep concurrent tabs from reading the same history before either saves.
      const verdict = await db.transaction("rw", db.runs, async () => {
        const runs = await runsRepo.forDrill(rec.drillId, rec.variant);
        const prior = runs.filter((r) => r.timestamp <= rec.timestamp).map((r) => r.score);
        const result = classifyRun(prior, rec.score, rec.higherIsBetter);
        await runsRepo.add(rec);
        return result;
      });
      set((s) => ({
        runsVersion: s.runsVersion + 1,
        storageUnavailable: false,
        lastVerdict:
          s.lastVerdict?.key === key
            ? { key, status: "ready", verdict, unit: rec.unit, score: rec.score }
            : s.lastVerdict,
      }));
      return true;
    } catch {
      set((s) => ({
        storageUnavailable: true,
        lastVerdict: s.lastVerdict?.key === key ? { key, status: "unsaved" } : s.lastVerdict,
      }));
      return false;
    }
  },
  loadSoundPrefs: async () => {
    const initial = get().soundPrefs;
    try {
      const prefs = (await settingsRepo.get()).sound;
      // A toggle while loading takes precedence over an older saved value.
      if (get().soundPrefs !== initial) return;
      sound.setSfx(prefs.sfx);
      sound.setAmbient(prefs.ambient);
      set({ soundPrefs: prefs });
    } catch {
      set({ storageUnavailable: true });
    }
  },
  setSoundPref: (key, on) => {
    const prefs = { ...get().soundPrefs, [key]: on };
    if (key === "sfx") sound.setSfx(on);
    else sound.setAmbient(on);
    set({ soundPrefs: prefs });
    void settingsRepo.set("sound", prefs).catch(() => set({ storageUnavailable: true }));
  },
}));
