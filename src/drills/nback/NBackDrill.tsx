import { useRef, useState } from "react";
import { PlayHint, timedPress, usePlayKeys } from "../controls";
import { GameShell } from "../../components/GameShell";
import { Results } from "../../components/Results";
import { StatLine } from "../../components/StatLine";
import { Btn } from "../../components/Btn";
import { DrillIntro } from "../../components/DrillIntro";
import { TrialMeter } from "../../components/TrialMeter";
import { sound } from "../../audio/engine";
import { createRng, randInt } from "../../engine/rng";
import { runTrialLoop } from "../../engine/scheduler";
import { useRunHandle } from "../../engine/useRunHandle";
import type { RunMeta, TrialEvent } from "../../engine/types";
import { scoreNBack } from "./score";
import type { NBackConfig } from "./score";

interface Props {
  config: NBackConfig;
  variant?: string;
  onComplete: (events: TrialEvent[], meta: RunMeta) => void;
  onExit: () => void;
}

type Phase = "intro" | "run" | "done";
type Flash = "hit" | "fa" | "miss" | null;

export function NBackDrill({ config, variant, onComplete, onExit }: Props) {
  const fixedN = variant === "3-back" ? 3 : variant === "2-back" ? 2 : null;
  const [phase, setPhase] = useState<Phase>("intro");
  const [n, setN] = useState(fixedN ?? 2);
  const [activeCell, setActiveCell] = useState<number | null>(null);
  const [flash, setFlash] = useState<Flash>(null);
  const [trialNo, setTrialNo] = useState(0);
  const [events, setEvents] = useState<TrialEvent[]>([]);
  const active = phase === "run";
  const { setHandle, interrupted } = useRunHandle(active, () => setPhase("intro"));

  const seqRef = useRef<number[]>([]);
  const eventsRef = useRef<TrialEvent[]>([]);
  const respondedRef = useRef(false);
  const shownAtRef = useRef(0);

  const isMatch = (i: number, nn: number) => {
    const seq = seqRef.current;
    return i >= nn && seq[i] === seq[i - nn];
  };

  const start = (nn: number) => {
    const rng = createRng(config.seed ?? Date.now());
    const seq: number[] = [];
    for (let i = 0; i < config.trials; i++) {
      if (i >= nn && rng() < config.matchRate) seq.push(seq[i - nn] as number);
      else seq.push(randInt(rng, 9));
    }
    seqRef.current = seq;
    eventsRef.current = [];
    setN(nn);
    setPhase("run");
    setFlash(null);
    setHandle(
      runTrialLoop({
        trials: config.trials,
        stimulusMs: config.isiMs,
        blankMs: config.flashMs,
        onStimulus: (i) => {
          respondedRef.current = false;
          shownAtRef.current = performance.now();
          setTrialNo(i);
          setFlash(null);
          setActiveCell(seq[i] as number);
        },
        onStimulusEnd: (i) => {
          if (!respondedRef.current) {
            if (isMatch(i, nn)) {
              eventsRef.current.push({ trial: i, kind: "target", response: "miss" });
              setFlash("miss");
            } else {
              eventsRef.current.push({
                trial: i,
                kind: "nontarget",
                response: "correctReject",
              });
            }
          }
          respondedRef.current = true;
          setActiveCell(null);
        },
        onDone: () => {
          const done = eventsRef.current;
          setEvents(done);
          setPhase("done");
          onComplete(done, { variant: `${nn}-back` });
        },
      }),
    );
  };

  const callMatch = () => {
    if (phase !== "run" || respondedRef.current || activeCell === null) return;
    const rt = performance.now() - shownAtRef.current;
    if (rt >= config.isiMs) return;
    respondedRef.current = true;
    const i = trialNo;
    if (isMatch(i, n)) {
      eventsRef.current.push({ trial: i, kind: "target", response: "hit", rt });
      sound.play("good");
      setFlash("hit");
    } else {
      eventsRef.current.push({ trial: i, kind: "nontarget", response: "falseAlarm", rt });
      sound.play("bad");
      setFlash("fa");
    }
  };

  usePlayKeys(active, "space", callMatch);

  const score = phase === "done" ? scoreNBack(events) : null;
  const glow =
    flash === "hit"
      ? "var(--color-green)"
      : flash === "fa"
        ? "var(--color-rose)"
        : "var(--color-cyan)";

  return (
    <GameShell title="N-BACK" sub={phase === "intro" && !fixedN ? "working memory" : `working memory · ${n}-back`} accent="cyan" onExit={onExit}>
      {phase === "intro" && (
        <DrillIntro
          accent="cyan"
          glyph="◉"
          specs={[`${config.trials} trials`, `${(config.isiMs / 1000).toFixed(1)} s lit`, "3 × 3 grid"]}
          actions={
            <>
              {fixedN !== 3 && (
                <Btn onClick={() => start(2)} big solid accent="cyan">
                  2-BACK
                </Btn>
              )}
              {fixedN !== 2 && (
                <Btn onClick={() => start(3)} big solid={fixedN === 3} accent="violet">
                  3-BACK
                </Btn>
              )}
            </>
          }
        >
          Tap <b className="text-cyan">MATCH</b> when the same cell lights up as{" "}
          <b className="text-cyan">{fixedN ?? "N"} steps back</b>.{" "}
          {fixedN === 3
            ? "Compare the fourth cell with the first, then the fifth with the second."
            : "For 2-back, compare the third cell with the first, then the fourth with the second."}
          <PlayHint interrupted={interrupted} control="space" />
        </DrillIntro>
      )}
      {phase === "run" && (
        <div data-play-controls className="flex touch-manipulation select-none w-full flex-col items-center gap-6">
          <TrialMeter current={trialNo} total={config.trials} color="var(--color-cyan)" />
          <div className="glass hud-corners grid grid-cols-3 gap-2.5 rounded-2xl p-3" style={{ ["--c" as string]: glow }}>
            {Array.from({ length: 9 }).map((_, i) => {
              const on = activeCell === i;
              return (
                <div
                  key={i}
                  data-testid={`cell-${i}`}
                  className="relative h-[78px] w-[78px] rounded-lg border transition-all duration-150 sm:h-[86px] sm:w-[86px]"
                  style={{
                    background: on
                      ? `radial-gradient(circle at 50% 40%, color-mix(in srgb, ${glow} 70%, white), ${glow})`
                      : "linear-gradient(180deg, var(--color-panel-hi), var(--color-panel))",
                    borderColor: on ? glow : "var(--color-edge)",
                    boxShadow: on
                      ? `0 0 28px ${glow}, 0 0 60px -10px ${glow}, inset 0 1px 0 rgb(255 255 255 / 0.5)`
                      : "inset 0 1px 0 rgb(255 255 255 / 0.04)",
                    transform: on ? "scale(1.04)" : "none",
                  }}
                />
              );
            })}
          </div>
          <div className="h-5 font-mono text-xs font-semibold tracking-[0.2em]" aria-live="polite">
            {flash === "miss" && <span className="text-rose">MISSED A MATCH</span>}
            {flash === "hit" && <span className="text-green">MATCH</span>}
            {flash === "fa" && <span className="text-rose">NOT A MATCH</span>}
          </div>
          <Btn {...timedPress(callMatch)} big solid accent="cyan" sfx={null} style={{ minWidth: 220 }}>
            MATCH
          </Btn>
        </div>
      )}
      {phase === "done" && score && (
        <Results
          accent="cyan"
          headline={`${score.primary}%`}
          tag={`${n}-back accuracy`}
          onAgain={() => start(n)}
          onExit={onExit}
        >
          <StatLine label="HITS" value={score.breakdown.hits ?? 0} accent="green" />
          <StatLine label="MISSED MATCHES" value={score.breakdown.missedMatches ?? 0} accent="rose" />
          <StatLine label="FALSE ALARMS" value={score.breakdown.falseAlarms ?? 0} accent="rose" />
          <StatLine label="CORRECT PASSES" value={score.breakdown.correctPasses ?? 0} />
          <StatLine label="D-PRIME" value={(score.dPrime ?? 0).toFixed(2)} accent="cyan" />
        </Results>
      )}
    </GameShell>
  );
}
