import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sound } from "../audio/engine";
import { App } from "./App";
import { useAppStore } from "./store";
import { wipeData } from "../storage/exportImport";

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sound.setSfx(true);
  useAppStore.setState(useAppStore.getInitialState());
  await wipeData();
});

const button = (name: RegExp) => screen.getByRole("button", { name });

describe("mobile sound controls", () => {
  it.each([/Settings/i, /Pre \/ Post/i, /My baselines/i])("keeps one navigation tap on %s", (target) => {
    const play = vi.spyOn(sound, "play").mockImplementation(() => {});
    render(<App />);
    fireEvent.click(button(target));
    expect(play).toHaveBeenCalledExactlyOnceWith("tap", "menu");
  });

  it("previews a single success cue and leaves the audio route alone until selected", async () => {
    vi.spyOn(sound, "supported", "get").mockReturnValue(true);
    const play = vi.spyOn(sound, "play").mockImplementation(() => {});
    const session = { type: "auto" };
    vi.stubGlobal("navigator", { audioSession: session });
    render(<App />);
    fireEvent.click(button(/Settings/i));
    const test = button(/test sound/i);
    play.mockClear();
    fireEvent.click(test);
    expect(play).toHaveBeenCalledExactlyOnceWith("good", "menu");
    expect(session.type).toBe("auto");
    const route = screen.getByRole("switch", { name: /Use media playback/ });
    fireEvent.click(route);
    expect(session.type).toBe("playback");
    fireEvent.click(route);
    expect(session.type).toBe("auto");
    fireEvent.click(button(/SFX: sound effects/));
    expect(test).toBeDisabled();
    fireEvent.click(button(/SFX: sound effects/));
    expect(test).toBeEnabled();
    expect(play).toHaveBeenLastCalledWith("toggle", "menu");
    await screen.findByText(/These drills apply/);
  });
});
