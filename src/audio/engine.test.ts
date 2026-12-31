import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const starts = vi.fn();
const gain = () => ({
  value: 0,
  setValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
});
const contexts: FakeContext[] = [];
class FakeContext extends EventTarget {
  currentTime = 0;
  state = "suspended";
  destination = {};
  resume = vi.fn(async () => { this.change("running"); });
  constructor() {
    super();
    contexts.push(this);
  }
  change(state: string) {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
  createGain() {
    return { gain: gain(), connect: (v: unknown) => v };
  }
  createOscillator() {
    return { frequency: gain(), connect: (v: unknown) => v, start: starts, stop: vi.fn() };
  }
}

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  contexts.length = 0;
  starts.mockClear();
  vi.stubGlobal("AudioContext", FakeContext);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("mobile audio", () => {
  it("delivers the first tap once when the context wakes asynchronously", async () => {
    let ready!: () => void;
    vi.stubGlobal("AudioContext", class extends FakeContext {
      override resume = vi.fn(() => new Promise<void>((resolve) => {
        ready = () => { this.change("running"); resolve(); };
      }));
    });
    const { sound } = await import("./engine");
    sound.play("tap");
    expect(starts).not.toHaveBeenCalled();
    ready();
    await Promise.resolve();
    expect(starts).toHaveBeenCalledOnce();
  });

  it("tolerates a cold tablet audio session for a menu tap but expires game feedback", async () => {
    vi.stubGlobal("AudioContext", class extends FakeContext {
      override resume = vi.fn(async () => {});
    });
    const { sound } = await import("./engine");
    sound.play("tap", "menu");
    const ctx = contexts[0]!;
    vi.advanceTimersByTime(800);
    ctx.change("running");
    expect(starts).toHaveBeenCalledOnce();
    ctx.change("suspended");
    sound.play("tap", "menu");
    sound.play("good");
    vi.advanceTimersByTime(300);
    ctx.change("running");
    expect(starts).toHaveBeenCalledOnce();
    ctx.change("suspended");
    sound.play("tap", "menu");
    vi.advanceTimersByTime(2100);
    ctx.change("running");
    expect(starts).toHaveBeenCalledOnce();
  });

  it("recovers on touchend after a blocked resume, without duplicating the click", async () => {
    vi.stubGlobal("AudioContext", class extends FakeContext {
      override resume = vi.fn(async () => {
        if (this.resume.mock.calls.length === 1) throw new Error("gesture required");
        this.change("running");
      });
    });
    const { sound } = await import("./engine");
    sound.play("tap");
    await Promise.resolve();
    window.dispatchEvent(new Event("touchend"));
    window.dispatchEvent(new Event("click"));
    expect(starts).toHaveBeenCalledOnce();
  });

  it("recovers after interruption and does not replay a stale or muted cue", async () => {
    const { sound } = await import("./engine");
    sound.play("tap");
    const ctx = contexts[0]!;
    ctx.change("interrupted");
    ctx.resume.mockImplementation(async () => {});
    sound.play("tap");
    vi.advanceTimersByTime(1000);
    ctx.change("running");
    expect(starts).toHaveBeenCalledOnce();
    ctx.change("suspended");
    sound.play("tap");
    sound.setSfx(false);
    ctx.change("running");
    expect(starts).toHaveBeenCalledOnce();
    sound.setSfx(true);
    ctx.change("interrupted");
    ctx.resume.mockImplementation(async () => ctx.change("running"));
    window.dispatchEvent(new Event("pointerup"));
    expect(ctx.state).toBe("running");
    sound.play("tap");
    expect(starts).toHaveBeenCalledTimes(2);
  });

  it("replaces a closed context and respects a disabled sound preference", async () => {
    const { sound } = await import("./engine");
    sound.setSfx(false);
    sound.play("tap");
    expect(contexts).toHaveLength(0);
    sound.setSfx(true);
    sound.play("tap");
    contexts[0]!.change("closed");
    sound.play("tap");
    expect(contexts).toHaveLength(2);
    expect(starts).toHaveBeenCalledTimes(2);
  });
});
