import type { DrillId } from "../engine/types";
import { validSetting } from "./validation";
import { db, type CortexDeckDB } from "./db";

export interface PrePostSession {
  /** shared tag on both halves of the session */
  tag: string;
  /** Original order survives changes to Settings. Older sessions store only a tag. */
  batteryDrills?: DrillId[];
}

export interface SoundPrefs {
  /** short acknowledgements of input and results */
  sfx: boolean;
  /** optional ambient drone */
  ambient: boolean;
}

export interface AppSettings {
  /** drills chosen for the pre/post battery */
  batteryDrills: DrillId[];
  /** a battery is in progress, or an after battery is pending */
  activePrePost: PrePostSession | null;
  sound: SoundPrefs;
}

export const DEFAULT_SETTINGS: AppSettings = {
  batteryDrills: ["stroop", "reaction", "gonogo"],
  activePrePost: null,
  sound: { sfx: true, ambient: false },
};

export function createSettingsRepo(database: CortexDeckDB = db) {
  return {
    async get(): Promise<AppSettings> {
      const rows = await database.settings.toArray();
      const stored = Object.fromEntries(rows.filter(validSetting).map((r) => [r.key, r.value]));
      return { ...DEFAULT_SETTINGS, ...stored } as AppSettings;
    },

    async set<K extends keyof AppSettings>(
      key: K,
      value: AppSettings[K],
    ): Promise<void> {
      await database.settings.put({ key, value });
    },

    async clearAll(): Promise<void> {
      await database.settings.clear();
    },
  };
}

export type SettingsRepo = ReturnType<typeof createSettingsRepo>;
export const settingsRepo = createSettingsRepo();
