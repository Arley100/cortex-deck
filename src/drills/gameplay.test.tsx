import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRng, randInt } from "../engine/rng";
import { GONOGO_DEFAULTS } from "./gonogo";
import { GoNoGoDrill } from "./gonogo/GoNoGoDrill";
import { MATHSPRINT_DEFAULTS } from "./mathsprint";
import { makeQuestion, MathSprintDrill } from "./mathsprint/MathSprintDrill";
import { NBACK_DEFAULTS } from "./nback";
import { NBackDrill } from "./nback/NBackDrill";
import { REACTION_DEFAULTS } from "./reaction";
import { ReactionDrill } from "./reaction/ReactionDrill";
import { SEQUENCE_DEFAULTS } from "./sequence";
import { SequenceDrill } from "./sequence/SequenceDrill";
import { STROOP_DEFAULTS } from "./stroop";
import { makeStroopTrial, StroopDrill } from "./stroop/StroopDrill";

const start = () => fireEvent.click(screen.getByRole("button", { name: "START" }));
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const press = (key: string) => fireEvent.keyDown(document.body, { key });

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("round integrity", () => {
  it("returns to the intro and discards unseen trials when the page becomes hidden", () => {
    const onComplete = vi.fn();
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const config = { ...GONOGO_DEFAULTS, trials: 2, goRate: 1 };
    render(<GoNoGoDrill config={config} onComplete={onComplete} onExit={vi.fn()} />);
    start();
    press(" ");
    hidden.mockReturnValue(true);
    fireEvent(document, new Event("visibilitychange"));
    advance(5000);
    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getByText(/Round interrupted/)).toBeVisible();
    hidden.mockReturnValue(false);
    start();
    advance(5000);
    expect(onComplete).toHaveBeenCalledOnce();
    expect(onComplete.mock.calls[0]?.[0]).toMatchObject([{ response: "miss" }, { response: "miss" }]);
    expect(screen.getByText("No hits")).toBeVisible();
    fireEvent(window, new Event("pagehide"));
    expect(screen.queryByText(/Round interrupted/)).toBeNull();
  });

  it("counts an early pointer press once, before release, and measures valid contacts", () => {
    // jsdom does not implement PointerEvent. Use an event with button and detail.
    vi.stubGlobal("PointerEvent", MouseEvent);
    const onComplete = vi.fn();
    const config = { ...REACTION_DEFAULTS, trials: 2, minDelayMs: 500, maxDelayMs: 500 };
    render(<ReactionDrill config={config} onComplete={onComplete} onExit={vi.fn()} />);
    start();
    const panel = screen.getByRole("button", { name: /WAIT/ });
    advance(400);
    fireEvent.pointerDown(panel, { button: 0 });
    advance(200);
    fireEvent.click(panel, { detail: 1 });
    expect(panel).toHaveTextContent(/TOO SOON/);
    press(" ");
    advance(740);
    fireEvent.pointerDown(panel, { button: 0 });
    advance(100);
    fireEvent.click(panel, { detail: 1 });
    expect(panel).toHaveTextContent(/WAIT/);
    advance(630);
    press(" ");
    expect(onComplete).toHaveBeenCalledOnce();
    expect(onComplete.mock.calls[0]?.[0]).toMatchObject([
      { response: "falseAlarm", trial: 0 },
      { response: "hit", trial: 0, rt: 240 },
      { response: "hit", trial: 1, rt: 230 },
    ]);
  });

  it("ignores held keys, text entry, and taps in a blank between Go/No-Go trials", () => {
    const onComplete = vi.fn();
    const config = { ...GONOGO_DEFAULTS, trials: 2, goRate: 1 };
    render(<><input aria-label="Note" /><GoNoGoDrill config={config} onComplete={onComplete} onExit={vi.fn()} /></>);
    start();
    fireEvent.keyDown(screen.getByRole("textbox"), { key: " " });
    fireEvent.keyDown(document.body, { key: " ", repeat: true });
    fireEvent.keyDown(document.body, { key: " ", ctrlKey: true });
    advance(config.windowMs);
    press(" ");
    advance(config.blankMs + 200);
    press(" ");
    press(" ");
    advance(2000);
    expect(onComplete.mock.calls[0]?.[0]).toMatchObject([
      { response: "miss" },
      { response: "hit", rt: 200 },
    ]);
  });

  it("records N-Back at contact even when the press ends in the following trial", () => {
    vi.stubGlobal("PointerEvent", MouseEvent);
    const onComplete = vi.fn();
    const config = { ...NBACK_DEFAULTS, trials: 4, seed: 1, matchRate: 1 };
    render(<NBackDrill config={config} onComplete={onComplete} onExit={vi.fn()} />);
    fireEvent.click(screen.getByText("2-BACK"));
    const match = screen.getByRole("button", { name: "MATCH" });
    const period = config.isiMs + config.flashMs;
    advance(2 * period + config.isiMs - 50);
    fireEvent.pointerDown(match, { button: 0 });
    advance(config.flashMs + 100);
    fireEvent.click(match, { detail: 1 });
    advance(period);
    expect(onComplete.mock.calls[0]?.[0].slice(2)).toMatchObject([
      { trial: 2, response: "hit", rt: config.isiMs - 50 },
      { trial: 3, response: "miss" },
    ]);
  });

  it("ignores a Sequence press begun during playback and released during recall", () => {
    vi.stubGlobal("PointerEvent", MouseEvent);
    const onComplete = vi.fn();
    const seed = 1;
    const wrong = ((randInt(createRng(seed), 4) + 1) % 4) + 1;
    render(<SequenceDrill config={{ ...SEQUENCE_DEFAULTS, seed }}
      onComplete={onComplete} onExit={vi.fn()} />);
    start();
    const pad = screen.getByRole("button", { name: "pad " + wrong });
    advance(1100);
    fireEvent.pointerDown(pad, { button: 0 });
    advance(100);
    fireEvent.click(pad, { detail: 1 });
    advance(350);
    expect(onComplete).not.toHaveBeenCalled();
    fireEvent.click(pad, { detail: 0 });
    advance(350);
    expect(onComplete).toHaveBeenCalledOnce();
  });

  it("keeps the previous N-Back variant and emits one event per trial", () => {
    const onComplete = vi.fn();
    const config = { ...NBACK_DEFAULTS, trials: 4, seed: 1, matchRate: 1 };
    render(<NBackDrill config={config} variant="3-back" onComplete={onComplete} onExit={vi.fn()} />);
    expect(screen.queryByText("2-BACK")).toBeNull();
    fireEvent.click(screen.getByText("3-BACK"));
    advance((config.isiMs + config.flashMs) * 3 + 100);
    press(" ");
    press(" ");
    advance(3000);
    expect(onComplete).toHaveBeenCalledWith([
      expect.objectContaining({ response: "correctReject", trial: 0 }),
      expect.objectContaining({ response: "correctReject", trial: 1 }),
      expect.objectContaining({ response: "correctReject", trial: 2 }),
      expect.objectContaining({ response: "hit", trial: 3 }),
    ], { variant: "3-back" });
  });

  it("always samples distinct nonnegative choices and rejects impossible Math Sprint setups", () => {
    const rng = createRng(42);
    for (let i = 0; i < 100; i++) {
      const { choices, answer } = makeQuestion(rng, MATHSPRINT_DEFAULTS);
      expect(new Set(choices).size).toBe(4);
      expect(choices).toContain(answer);
      expect(choices.every((n) => n >= 0 && Math.abs(n - answer) <= 6)).toBe(true);
    }
    expect(() => makeQuestion(rng, { ...MATHSPRINT_DEFAULTS, distractorSpread: 1 })).toThrow(RangeError);
  });

  it.each(["Stroop", "Math Sprint"])("counts one %s press just before time expires", (name) => {
    vi.stubGlobal("PointerEvent", MouseEvent);
    const onComplete = vi.fn();
    const props = { onComplete, onExit: vi.fn() };
    render(name === "Stroop"
      ? <StroopDrill {...props} config={{ ...STROOP_DEFAULTS, seconds: 2, seed: 1 }} />
      : <MathSprintDrill {...props} config={{ ...MATHSPRINT_DEFAULTS, seconds: 2, seed: 1 }} />);
    start();
    const choice = screen.getAllByRole("button", { name: name === "Stroop" ? "RED" : /^\d+$/ })[0]!;
    advance(100);
    fireEvent.pointerDown(choice, { button: 0 });
    fireEvent.click(choice, { detail: 1 });
    advance(1850);
    fireEvent.pointerDown(choice, { button: 0 });
    advance(100);
    expect(onComplete.mock.calls[0]?.[0]).toMatchObject([{ rt: 100 }, { rt: 1850 }]);
  });

  it("keeps Math Sprint keyboard focus across questions and refuses answers past deadline", () => {
    const onComplete = vi.fn();
    render(
      <MathSprintDrill config={{ ...MATHSPRINT_DEFAULTS, seconds: 2, seed: 1 }}
        onComplete={onComplete} onExit={vi.fn()} />,
    );
    start();
    const first = screen.getAllByRole("button", { name: /^\d+$/ })[0]!;
    first.focus();
    fireEvent.keyDown(first, { key: "1" });
    expect(first).toHaveFocus();
    const now = vi.spyOn(performance, "now").mockReturnValue(2500);
    fireEvent.click(first);
    now.mockRestore();
    advance(2000);
    expect(onComplete.mock.calls[0]?.[0]).toHaveLength(1);
  });

  it("accepts Sequence keys during recall only and reports the first missed step", () => {
    const onComplete = vi.fn();
    const seed = 1;
    const pad = randInt(createRng(seed), 4);
    const wrong = String(((pad + 1) % 4) + 1);
    render(
      <SequenceDrill config={{ ...SEQUENCE_DEFAULTS, seed }}
        onComplete={onComplete} onExit={vi.fn()} />,
    );
    start();
    press(wrong);
    advance(1200);
    press(String(pad + 1));
    advance(2500);
    press(wrong);
    advance(350);
    expect(onComplete.mock.calls[0]?.[0]).toMatchObject([
      { response: "correct" }, { response: "wrong" },
    ]);
    expect(screen.getByText(/First missed pad at tap 1 of 2/)).toBeVisible();
  });
});

describe("Stroop trial mix", () => {
  it("chooses the advertised share of incongruent trials without accidental mismatches", () => {
    const rng = createRng(7);
    const differs = (rate: number) => {
      const trial = makeStroopTrial(rng, rate);
      return trial.inkName !== trial.word;
    };
    for (let i = 0; i < 40; i++) {
      expect(differs(0)).toBe(false);
      expect(differs(1)).toBe(true);
    }
    const sample = Array.from({ length: 10000 }, () => differs(STROOP_DEFAULTS.incongruentRate));
    expect(sample.filter(Boolean).length / sample.length).toBeCloseTo(0.75, 1);
  });

  it("maps keys 1 to 4 in display order without counting repeats", () => {
    const onComplete = vi.fn();
    const seed = 20;
    const trial = makeStroopTrial(createRng(seed), STROOP_DEFAULTS.incongruentRate);
    render(
      <StroopDrill config={{ ...STROOP_DEFAULTS, seconds: 2, seed }}
        onComplete={onComplete} onExit={vi.fn()} />,
    );
    start();
    const key = String(["RED", "GREEN", "BLUE", "AMBER"].indexOf(trial.inkName) + 1);
    press(key);
    fireEvent.keyDown(document.body, { key, repeat: true });
    advance(2000);
    expect(onComplete.mock.calls[0]?.[0]).toMatchObject([{ response: "correct" }]);
  });
});
