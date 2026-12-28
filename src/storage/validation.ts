import type { DrillId, ScoreUnit } from "../engine/types";
import type { RunRecord, SettingRecord } from "./types";

const units: Record<DrillId, ScoreUnit> = {
  nback: "%",
  stroop: "count",
  sequence: "span",
  mathsprint: "count",
  reaction: "ms",
  gonogo: "%",
};

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function drillId(value: unknown): value is DrillId {
  return typeof value === "string" && Object.hasOwn(units, value);
}

export function isBattery(value: unknown): value is DrillId[] {
  return Array.isArray(value) && value.length === 3 && new Set(value).size === 3 &&
    value.every(drillId);
}

function tag(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function validSetting(row: unknown): row is SettingRecord {
  if (!object(row)) return false;
  const v = row.value;
  switch (row.key) {
    case "sound":
      return object(v) && typeof v.sfx === "boolean" && typeof v.ambient === "boolean";
    case "batteryDrills":
      return isBattery(v);
    case "activePrePost":
      return v === null || (object(v) && tag(v.tag) &&
        (v.batteryDrills === undefined || isBattery(v.batteryDrills)));
    default:
      return false;
  }
}

function nbackLevel(value: unknown) {
  return value === "2-back" || value === "3-back";
}

export function validRun(row: unknown): row is RunRecord {
  if (!object(row) || !drillId(row.drillId)) return false;
  if (row.unit !== units[row.drillId] || row.higherIsBetter !== (row.drillId !== "reaction") ||
      typeof row.timestamp !== "number" || !Number.isFinite(new Date(row.timestamp).getTime()) ||
      typeof row.score !== "number" || !Number.isSafeInteger(row.score) || row.score < 0 ||
      (row.unit === "%" && row.score > 100) ||
      !object(row.breakdown) || !Object.values(row.breakdown).every(Number.isFinite) ||
      (row.dPrime !== undefined && !Number.isFinite(row.dPrime))) return false;
  if (row.variant === "battery") {
    return tag(row.sessionTag) && (row.phase === "pre" || row.phase === "post") &&
      (row.batteryVariant === undefined || (row.drillId === "nback" && nbackLevel(row.batteryVariant)));
  }
  return row.phase === undefined && row.sessionTag === undefined && row.batteryVariant === undefined &&
    (row.drillId === "nback" ? nbackLevel(row.variant) : row.variant === "default");
}
