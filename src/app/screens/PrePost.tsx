import { useCallback, useEffect, useMemo, useState } from "react";
import { sound } from "../../audio/engine";
import { Btn } from "../../components/Btn";
import { DrillHost } from "../../components/DrillHost";
import { formatValue } from "../../components/format";
import { GlitchText } from "../../components/GlitchText";
import { drillEntry } from "../../drills/registry";
import type { DrillId, RunMeta, TrialEvent } from "../../engine/types";
import { PipSays } from "../../mascot/PipSays";
import { renderShareCard } from "../../share/shareCard";
import { discardBattery, loadBattery, saveBatteryRun, type BatteryStep } from "../../storage/batteryRepo";
import { localDate } from "../../storage/localDate";
import {
  BATTERY_FACTORIES,
  BATTERY_VARIANT,
  computeDeltas,
  formatDelta,
  newSessionTag,
  type DrillDelta,
} from "../prepost";
import { useAppStore } from "../store";

type Stage =
  | { name: "loading" }
  | { name: "idle"; resume: BatteryStep | null }
  | ({ name: "battery" } & BatteryStep)
  | { name: "saving" }
  | { name: "error" }
  | { name: "await"; next: BatteryStep }
  | { name: "results"; deltas: DrillDelta[] };

const VIOLET = { ["--c" as string]: "var(--color-violet)" };

export function PrePost() {
  const navigate = useAppStore((s) => s.navigate);
  const [reload, setReload] = useState(0);
  const [level, setLevel] = useState<string>();
  const [stage, setStage] = useState<Stage>({ name: "loading" });
  const [batteryIds, setBatteryIds] = useState<DrillId[]>([]);

  useEffect(() => {
    let alive = true;
    void loadBattery().then(({ ids, resume, runs }) => {
      if (!alive) return;
      setBatteryIds(ids);
      setLevel(runs.find((r) => r.drillId === "nback" && r.phase === "pre")?.batteryVariant);
      setStage({ name: "idle", resume });
    }).catch(() => {
      if (alive) setStage({ name: "error" });
    });
    return () => {
      alive = false;
    };
  }, [reload]);

  const names = useMemo(
    () =>
      Object.fromEntries(
        batteryIds.map((id) => [id, drillEntry(id).definition.name]),
      ) as Record<DrillId, string>,
    [batteryIds],
  );

  const resetView = useCallback(() => {
    setStage({ name: "loading" });
    setReload((n) => n + 1);
  }, []);

  const handleDrillComplete = useCallback(
    (events: TrialEvent[], meta?: RunMeta) => {
      if (stage.name !== "battery") return;
      const id = batteryIds[stage.index]!;
      const score = BATTERY_FACTORIES[id]().score(events);
      setStage({ name: "saving" });
      void saveBatteryRun({
        drillId: id,
        variant: BATTERY_VARIANT,
        batteryVariant: meta?.variant,
        timestamp: Date.now(),
        score: score.primary,
        unit: score.unit,
        higherIsBetter: score.higherIsBetter,
        breakdown: score.breakdown,
        dPrime: score.dPrime,
        sessionTag: stage.tag,
        phase: stage.phase,
      }, batteryIds).then(({ next, runs }) => {
        if (id === "nback" && stage.phase === "pre") setLevel(meta?.variant);
        if (!next) {
          setStage({ name: "results", deltas: computeDeltas(runs, batteryIds, names) });
        } else if (stage.phase === "pre" && next.phase === "post") {
          setStage({ name: "await", next });
        } else {
          setStage({ name: "battery", ...next });
        }
      }).catch(() => setStage({ name: "error" }));
    },
    [stage, batteryIds, names],
  );

  const currentBatteryId =
    stage.name === "battery" ? (batteryIds[stage.index] as DrillId) : null;
  const currentDefinition = useMemo(
    () => (currentBatteryId ? BATTERY_FACTORIES[currentBatteryId]() : null),
    [currentBatteryId],
  );

  if (stage.name === "battery" && currentDefinition) {
    return (
      <div className="flex min-h-full flex-1 flex-col">
        <div className="mb-3 flex items-center justify-center gap-2 font-mono text-xs tracking-wider text-muted">
          <span
            style={{ color: stage.phase === "pre" ? "var(--color-cyan)" : "var(--color-violet)" }}
          >
            {stage.phase === "pre" ? "BEFORE" : "AFTER"} BATTERY
          </span>
          <span aria-hidden="true">·</span>
          <span>
            DRILL {stage.index + 1} / {batteryIds.length}
          </span>
        </div>
        <DrillHost
          key={`${stage.tag}-${stage.phase}-${stage.index}`}
          definition={currentDefinition}
          onComplete={handleDrillComplete}
          variant={currentBatteryId === "nback" && stage.phase === "post" ? level : undefined}
          onExit={resetView}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            sound.play("tap", "menu");
            navigate({ name: "home" });
          }}
          className="flex min-h-11 items-center gap-2 font-mono text-sm tracking-wider text-muted transition hover:text-fg active:scale-95"
        >
          EXIT
        </button>
        <h1 className="font-mono text-lg font-extrabold tracking-[0.12em] text-violet">
          <GlitchText text="PRE / POST" />
        </h1>
      </div>
      <div className="hud-rule mb-6" style={VIOLET} />

      {(stage.name === "loading" || stage.name === "saving") && (
        <p className="text-sm text-muted" role="status">
          {stage.name === "loading" ? "Loading…" : "Saving drill…"}
        </p>
      )}
      {stage.name === "error" && (
        <div className="flex flex-col gap-4">
          <p role="alert" className="text-sm text-amber">
            Could not load or save this session. Check local storage or changes in another tab.
          </p>
          <Btn onClick={resetView}>RELOAD SAVED DRILLS</Btn>
        </div>
      )}

      {stage.name === "idle" && (
        <div className="flex flex-col gap-5">
          <Steps active={stage.resume?.phase === "post" ? 2 : 0} />
          <div
            className="glass hud-corners rise flex flex-col items-center gap-5 rounded-2xl px-5 py-6 text-center"
            style={VIOLET}
          >
            <p className="text-base leading-relaxed text-fg/85">
              Play three drills before an activity, then repeat them after. Compare your
              scores side by side. Practice, fatigue and chance can all affect the difference.
            </p>
            <ul className="flex flex-wrap justify-center gap-2" aria-label="battery drills">
              {batteryIds.map((id) => (
                <li
                  key={id}
                  className="rounded-sm border border-violet/40 px-2 py-0.5 font-mono text-xs tracking-widest text-violet uppercase"
                >
                  {names[id]}
                </li>
              ))}
              <li className="rounded-sm border border-edge px-2 py-0.5 font-mono text-xs tracking-widest text-muted">
                {batteryIds.includes("sequence") ? "VARIABLE LENGTH" : "ABOUT 1–2 MIN"}
              </li>
            </ul>
            {stage.resume ? (
              <div className="flex flex-col items-center gap-3">
                <p className="text-sm text-muted">
                  {stage.resume.index === 0 && stage.resume.phase === "post"
                    ? "Your Before scores are saved. Ready for After?"
                    : `Continue ${stage.resume.phase === "pre" ? "Before" : "After"} at drill ${stage.resume.index + 1} of 3.`}
                </p>
                <Btn
                  onClick={() => setStage({ name: "battery", ...stage.resume! })}
                  big solid accent="violet"
                >
                  {stage.resume.index ? "RESUME" : "START"} {stage.resume.phase === "pre" ? "BEFORE" : "AFTER"}
                </Btn>
                <button
                  type="button"
                  className="py-3 font-mono text-xs tracking-[0.2em] text-muted hover:text-fg"
                  onClick={() => {
                    setStage({ name: "loading" });
                    void discardBattery(stage.resume!.tag).then(resetView, () => setStage({ name: "error" }));
                  }}
                >
                  DISCARD SESSION
                </button>
              </div>
            ) : (
              <Btn
                onClick={() => setStage({ name: "battery", phase: "pre", tag: newSessionTag(), index: 0 })}
                big solid accent="cyan"
              >
                START BEFORE
              </Btn>
            )}
          </div>
        </div>
      )}

      {stage.name === "await" && (
        <div className="flex flex-col gap-5">
          <Steps active={1} />
          <div
            className="glass hud-corners rise flex flex-col items-center gap-5 rounded-2xl px-5 py-6 text-center"
            style={VIOLET}
          >
            <p className="text-base leading-relaxed text-fg/85">
              Before scores saved. Leave this tab and do your activity. Open Pre/Post
              in this browser afterward to finish the same three drills.
            </p>
            <Btn onClick={() => setStage({ name: "battery", ...stage.next })} big solid accent="violet">
              START AFTER
            </Btn>
          </div>
        </div>
      )}

      {stage.name === "results" && (
        <PrePostResults deltas={stage.deltas} onDone={() => navigate({ name: "home" })} />
      )}
    </div>
  );
}

const STEPS = ["BEFORE", "ACTIVITY", "AFTER"];

function Steps({ active }: { active: number }) {
  return (
    <ol className="flex items-start gap-2 font-mono text-xs tracking-wider">
      {STEPS.map((label, i) => (
        <li
          key={label}
          className="flex flex-1 flex-col gap-1.5"
          aria-current={i === active ? "step" : undefined}
        >
          <span
            className="h-1"
            style={{
              background:
                i < active
                  ? "color-mix(in srgb, var(--color-violet) 55%, transparent)"
                  : i === active
                    ? "var(--color-violet)"
                    : "var(--color-edge)",
              boxShadow: i === active ? "0 0 8px var(--color-violet)" : "none",
            }}
          />
          <span style={{ color: i === active ? "var(--color-violet)" : "var(--color-muted)" }}>
            {label}
          </span>
        </li>
      ))}
    </ol>
  );
}

function PrePostResults({ deltas, onDone }: { deltas: DrillDelta[]; onDone: () => void }) {
  const [date] = useState(() => new Date());
  const [card, setCard] = useState<{ blob: Blob; url: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let url: string | null = null;
    let alive = true;
    void renderShareCard(deltas, date).then((blob) => {
      if (!alive || !blob) return;
      url = URL.createObjectURL(blob);
      setCard({ blob, url });
    });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [deltas, date]);

  const fileName = `cortex-deck-prepost-${localDate(date)}.png`;

  const share = async () => {
    if (!card) return;
    const file = new File([card.blob], fileName, { type: "image/png" });
    if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        // If the browser cannot share files, offer the local PNG instead.
      }
    }
    const a = document.createElement("a");
    a.href = card.url;
    a.download = fileName;
    a.click();
    setNote("card downloaded");
  };

  return (
    <div className="flex flex-col gap-5">
      <PipSays
        mood="nod"
        line="Session saved. These scores describe just these two rounds."
        size={84}
      />
      <div className="glass hud-corners rise rounded-xl px-4 py-1" style={VIOLET}>
        {deltas.map((d) => (
          <div
            key={d.drillId}
            className="flex flex-wrap items-baseline justify-between gap-2 border-b border-edge/60 py-3 last:border-0"
          >
            <span className="sr-only">{formatDelta(d)}</span>
            <span aria-hidden="true" className="text-base font-semibold">
              {d.name}
            </span>
            <span aria-hidden="true" className="font-mono text-sm tabular-nums">
              {d.pre === null || d.post === null ? (
                <span className="text-muted">incomplete</span>
              ) : (
                <>
                  <span className="text-muted">{formatValue(d.pre, d.unit)}</span>
                  <span className="mx-1.5 text-violet">→</span>
                  <span>{formatValue(d.post, d.unit)}</span>
                  {d.pctChange !== null && (
                    <span className="ml-2 text-cyan">
                      {d.pctChange >= 0 ? "+" : "−"}
                      {Math.abs(d.pctChange)}%
                    </span>
                  )}
                </>
              )}
            </span>
          </div>
        ))}
      </div>
      <p className="text-sm leading-relaxed text-muted">
        Change is relative to Before.{" "}
        {deltas.some((d) => d.unit === "ms") && "Faster Reaction times show a decrease. "}
        A difference in scores cannot tell you what caused it.
      </p>
      {card && (
        <figure className="rise flex flex-col gap-3">
          <img
            src={card.url}
            alt="Share card summarizing this pre/post session"
            className="w-full rounded-lg border border-edge"
          />
          <Btn onClick={() => void share()} accent="violet" solid>
            SHARE CARD
          </Btn>
          {note && (
            <figcaption className="text-center font-mono text-xs tracking-widest text-muted">
              {note}
            </figcaption>
          )}
        </figure>
      )}
      <Btn onClick={onDone} accent="muted">
        DONE
      </Btn>
    </div>
  );
}
