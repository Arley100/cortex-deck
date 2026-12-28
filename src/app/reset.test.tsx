import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { resetSeconds } from "./drillLengths";
import { useAppStore } from "./store";
import { exportBundle, wipeData } from "../storage/exportImport";
import { DrillHost } from "../components/DrillHost";
import type { DrillContext } from "../engine/types";
import { goNoGoDefinition } from "../drills/gonogo";

const note = "Write one line in my lab report";
const button = (name: string | RegExp) => screen.getByRole("button", { name });

async function plan() {
  render(<App />);
  fireEvent.click(button(/start reset/i));
  const field = await screen.findByRole("textbox");
  fireEvent.change(field, { target: { value: note } });
  expect(field).toHaveValue(note);
}

afterEach(async () => {
  cleanup();
  vi.useRealTimers();
  useAppStore.setState(useAppStore.getInitialState());
  await wipeData();
});

describe("Quick reset", () => {
  it("saves the standard round, never includes the plan in a backup and offers no replay", async () => {
    await plan();
    vi.useFakeTimers();
    fireEvent.click(button("START"));
    act(() => { vi.advanceTimersByTime(resetSeconds * 1000); });
    vi.useRealTimers();
    expect(screen.getByText(note)).toBeInTheDocument();
    expect(screen.queryByText("AGAIN")).toBeNull();
    expect(screen.getByText("MISSED (no tap on go)")).toBeInTheDocument();
    await waitFor(() => expect(useAppStore.getState().lastVerdict?.status).toBe("ready"));
    const saved = await exportBundle();
    expect(saved.runs).toMatchObject([{ drillId: "gonogo", variant: "default" }]);
    expect(JSON.stringify(saved)).not.toContain(note);
    fireEvent.click(button("Start my task"));
    expect(screen.getByRole("heading", { name: note })).toBeInTheDocument();
    fireEvent.click(button("Back to deck"));
    expect(useAppStore.getState().screen).toEqual({ name: "home" });
  });

  it("can leave immediately with the intended action and no score", async () => {
    await plan();
    fireEvent.click(button("Skip to work"));
    expect(screen.getByRole("heading", { name: note })).toBeInTheDocument();
    expect((await exportBundle()).runs).toEqual([]);
  });

  it("returns to the intended action after a quiet break, without recording a game", async () => {
    await plan();
    vi.useFakeTimers();
    fireEvent.click(button(/Quiet break/));
    expect(screen.getByText("Look away from the screen.")).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(resetSeconds * 1000); });
    expect(screen.getByRole("heading", { name: note })).toBeInTheDocument();
    vi.useRealTimers();
    expect((await exportBundle()).runs).toEqual([]);
  });

  it("clears the note on exit even when reopening the same drill for practice", async () => {
    await plan();
    fireEvent.click(button("EXIT"));
    fireEvent.click(await screen.findByRole("button", { name: /Go \/ No-Go/ }));
    expect(await screen.findByText("HOW IT WORKS")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByText(note)).toBeNull();
  });

  it("ignores callbacks after a drill has been detached", () => {
    let ctx!: DrillContext;
    const onComplete = vi.fn();
    const onExit = vi.fn();
    const view = render(<DrillHost
      definition={{ ...goNoGoDefinition, run: (context) => { ctx = context; } }}
      onComplete={onComplete} onExit={onExit}
    />);
    view.unmount();
    ctx.complete([]);
    ctx.exit?.();
    expect(onComplete).not.toHaveBeenCalled();
    expect(onExit).not.toHaveBeenCalled();
  });
});
