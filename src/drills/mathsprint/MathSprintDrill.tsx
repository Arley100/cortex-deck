import { useRef, useState } from "react";
import { PlayHint, timedPress, usePlayKeys } from "../controls";
import { GameShell } from "../../components/GameShell";
import { Results } from "../../components/Results";
import { StatLine } from "../../components/StatLine";
import { Btn } from "../../components/Btn";
import { DrillIntro } from "../../components/DrillIntro";
import { TimeBar } from "../../components/TrialMeter";
import { sound } from "../../audio/engine";
import { useFlash } from "../../components/useFlash";
import { createRng, randInt, randIntIn, shuffle, type Rng } from "../../engine/rng";
import { runCountdown } from "../../engine/scheduler";
import { useRunHandle } from "../../engine/useRunHandle";
import type { RunMeta, TrialEvent } from "../../engine/types";
import { scoreMathSprint, type MathSprintConfig } from "./score";

interface Props {
  config: MathSprintConfig;
  onComplete: (events: TrialEvent[], meta: RunMeta) => void;
  onExit: () => void;
}

type Phase = "intro" | "run" | "done";

interface Question {
  a: number;
  b: number;
  op: "+" | "-" | "×";
  answer: number;
  choices: number[];
}

export function makeQuestion(rng: Rng, config: MathSprintConfig): Question {
  const op = (["+", "-", "×"] as const)[randInt(rng, 3)] as "+" | "-" | "×";
  let a: number, b: number, answer: number;
  if (op === "+") {
    a = randIntIn(rng, 5, 49);
    b = randIntIn(rng, 5, 49);
    answer = a + b;
  } else if (op === "-") {
    a = randIntIn(rng, 20, 79);
    b = randIntIn(rng, 5, a - 5);
    answer = a - b;
  } else {
    a = randIntIn(rng, 3, 12);
    b = randIntIn(rng, 3, 12);
    answer = a * b;
  }
  // Sample without replacement. An impossible configuration must never spin.
  const pool = Array.from(
    { length: 2 * config.distractorSpread + 1 },
    (_, i) => answer - config.distractorSpread + i,
  ).filter((value) => value >= 0 && value !== answer);
  if (config.choices > pool.length + 1) throw new RangeError("Not enough distinct choices");
  const wrong = shuffle(rng, pool).slice(0, config.choices - 1);
  return { a, b, op, answer, choices: shuffle(rng, [answer, ...wrong]) };
}

export function MathSprintDrill({ config, onComplete, onExit }: Props) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [question, setQuestion] = useState<Question | null>(null);
  const [timeLeft, setTimeLeft] = useState(config.seconds);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [flash, triggerFlash] = useFlash<"ok" | "no">(130);
  const [events, setEvents] = useState<TrialEvent[]>([]);
  const active = phase === "run";
  const { setHandle, interrupted } = useRunHandle(active, () => setPhase("intro"));

  const rngRef = useRef<Rng>(createRng(0));
  const eventsRef = useRef<TrialEvent[]>([]);
  const questionRef = useRef<Question | null>(null);
  const trialNoRef = useRef(0);
  const shownAtRef = useRef(0);
  const deadlineRef = useRef(0);
  const streakRef = useRef(0);

  const next = () => {
    const q = makeQuestion(rngRef.current, config);
    questionRef.current = q;
    shownAtRef.current = performance.now();
    setQuestion(q);
  };

  const start = () => {
    rngRef.current = createRng(config.seed ?? Date.now());
    eventsRef.current = [];
    trialNoRef.current = 0;
    streakRef.current = 0;
    setStreak(0);
    setCorrectCount(0);
    setTimeLeft(config.seconds);
    setPhase("run");
    const timer = runCountdown(config.seconds, setTimeLeft, () => {
      const done = eventsRef.current;
      setEvents(done);
      setPhase("done");
      onComplete(done, {});
    });
    deadlineRef.current = timer.deadline;
    setHandle(timer);
    next();
  };

  const answer = (value: number) => {
    const q = questionRef.current;
    if (phase !== "run" || performance.now() >= deadlineRef.current || !q) return;
    const correct = value === q.answer;
    eventsRef.current.push({
      trial: trialNoRef.current++,
      kind: "target",
      response: correct ? "correct" : "wrong",
      rt: performance.now() - shownAtRef.current,
      detail: { a: q.a, b: q.b, op: q.op },
    });
    if (correct) {
      streakRef.current++;
      setCorrectCount((c) => c + 1);
    } else {
      streakRef.current = 0;
    }
    setStreak(streakRef.current);
    sound.play(correct ? "good" : "bad");
    triggerFlash(correct ? "ok" : "no");
    next();
  };

  usePlayKeys(active, "digits", (index) => {
    const choice = question?.choices[index];
    if (choice !== undefined) answer(choice);
  });

  const score = phase === "done" ? scoreMathSprint(events) : null;

  return (
    <GameShell title="MATH SPRINT" sub="processing speed" accent="amber" onExit={onExit}>
      {phase === "intro" && (
        <DrillIntro
          accent="amber"
          glyph="✦"
          specs={[`${config.seconds} seconds`, "+ − ×", `${config.choices} choices`]}
          actions={
            <Btn onClick={start} big solid accent="amber">
              START
            </Btn>
          }
        >
          Solve each expression and choose the right answer.
          You have {config.seconds} seconds.
          <PlayHint interrupted={interrupted} control="digits" />
        </DrillIntro>
      )}
      {phase === "run" && question && (
        <div data-play-controls className="flex touch-manipulation select-none w-full flex-col items-center gap-6">
          <TimeBar left={timeLeft} total={config.seconds} color="var(--color-amber)" />
          <div className="flex w-full items-center justify-between font-mono text-[10px] tracking-[0.25em] text-muted">
            <span>
              <span className="tabular-nums text-fg">{correctCount}</span> SOLVED
            </span>
            <span
              className="flex items-center gap-1.5"
              style={{ color: streak > 1 ? "var(--color-amber)" : undefined }}
            >
              STREAK
              <span aria-hidden="true" className="flex gap-[2px]">
                {Array.from({ length: 8 }, (_, k) => (
                  <span
                    key={k}
                    className="h-2.5 w-1 transition-colors duration-200"
                    style={{
                      background: k < streak ? "var(--color-amber)" : "var(--color-edge)",
                      boxShadow: k < streak ? "0 0 6px var(--color-amber)" : "none",
                    }}
                  />
                ))}
              </span>
              <span className="tabular-nums">{streak}</span>
            </span>
          </div>
          <div
            className="glass hud-corners scanlines flex h-32 w-full items-center justify-center rounded-2xl transition-colors duration-100"
            style={{
              ["--c" as string]:
                flash === "ok"
                  ? "var(--color-green)"
                  : flash === "no"
                    ? "var(--color-rose)"
                    : "var(--color-amber)",
              borderColor:
                flash === "ok"
                  ? "var(--color-green)"
                  : flash === "no"
                    ? "var(--color-rose)"
                    : undefined,
            }}
          >
            <span className="font-mono text-5xl font-bold tabular-nums">
              {question.a} <span className="text-amber">{question.op}</span> {question.b}
            </span>
          </div>
          <div className="grid w-full grid-cols-2 gap-3">
            {question.choices.map((c, i) => (
              <button
                key={i}
                type="button"
                aria-keyshortcuts={String(i + 1)}
                {...timedPress(() => answer(c))}
                className="hud-btn hud-btn-lg w-full text-2xl tracking-normal"
                style={{ ["--c" as string]: "var(--color-amber)", color: "var(--color-fg)" }}
              >
                <span aria-hidden="true" className="hud-btn-edge" />
                <span aria-hidden="true" className="hud-btn-fill" />
                <span aria-hidden="true" className="absolute left-3 hidden text-xs opacity-70 pointer-fine:block">
                  {i + 1}
                </span>
                {c}
              </button>
            ))}
          </div>
        </div>
      )}
      {phase === "done" && score && (
        <Results
          accent="amber"
          headline={score.primary}
          tag={`solved in ${config.seconds}s`}
          onAgain={start}
          onExit={onExit}
        >
          <StatLine label="ACCURACY" value={`${score.breakdown.accuracy ?? 0}%`} accent="amber" />
          <StatLine label="CORRECT" value={score.breakdown.correct ?? 0} accent="green" />
          <StatLine label="WRONG" value={score.breakdown.wrong ?? 0} accent="rose" />
          <StatLine label="BEST STREAK" value={score.breakdown.bestStreak ?? 0} />
        </Results>
      )}
    </GameShell>
  );
}
