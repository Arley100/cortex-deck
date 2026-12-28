import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { DrillId } from "../engine/types";
import { saveBatteryRun } from "../storage/batteryRepo";
import { db } from "../storage/db";
import { wipeData } from "../storage/exportImport";
import { settingsRepo } from "../storage/settingsRepo";
import { PrePost } from "./screens/PrePost";
import { Settings } from "./screens/Settings";
import { useAppStore } from "./store";

afterEach(async () => {
  useAppStore.setState(useAppStore.getInitialState());
  await wipeData();
});

describe("battery and backup screens", () => {
  it("keeps the original N-back choice after settings change, reload, and Exit", async () => {
    const ids: DrillId[] = ["nback", "stroop", "mathsprint"];
    for (const drillId of ids) {
      await saveBatteryRun({
        sessionTag: "pp-5", phase: "pre", variant: "battery", drillId,
        batteryVariant: drillId === "nback" ? "3-back" : undefined,
        unit: drillId === "nback" ? "%" : "count", score: 75,
        timestamp: Date.now(), higherIsBetter: true, breakdown: {},
      }, ids);
    }
    await settingsRepo.set("batteryDrills", ["reaction", "sequence", "gonogo"]);
    render(<PrePost />);
    const start = await screen.findByRole("button", { name: "START AFTER" });
    const list = screen.getByRole("list", { name: "battery drills" });
    expect(within(list).getByText("N-Back")).toBeInTheDocument();
    expect(within(list).queryByText("Reaction")).toBeNull();
    fireEvent.click(start);
    expect(await screen.findByRole("button", { name: "3-BACK" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "2-BACK" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "EXIT" }));
    fireEvent.click(await screen.findByRole("button", { name: "DISCARD SESSION" }));
    expect(await screen.findByRole("button", { name: "START BEFORE" })).toBeInTheDocument();
    expect(screen.getByText("Reaction")).toBeInTheDocument();
  });

  it("keeps Settings open until a confirmed backup replacement finishes", async () => {
    let resolveRead!: (value: string) => void;
    const reading = new Promise<string>((resolve) => { resolveRead = resolve; });
    const file = Object.assign(new File([], "backup.json"), { text: () => reading });
    render(<Settings />);
    fireEvent.change(screen.getByLabelText("import file"), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "REPLACE DATA" }));
    const exit = screen.getByRole("button", { name: "EXIT" });
    expect(exit).toBeDisabled();
    expect(screen.getByRole("switch", { name: /Sound effects/ })).toBeDisabled();
    resolveRead(JSON.stringify({ app: "cortex-deck", version: 1, runs: [], settings: [] }));
    expect(await screen.findByText("imported 0 runs")).toBeInTheDocument();
    expect(exit).toBeEnabled();
    expect(screen.getByRole("switch", { name: /Sound effects/ })).toBeEnabled();
  });

  it("releases the settings controls after a failed import without losing the existing data", async () => {
    await settingsRepo.set("sound", { ambient: false, sfx: false });
    const file = Object.assign(new File([], "invalid.json"), { text: async () => "?" });
    render(<Settings />);
    fireEvent.change(screen.getByLabelText("import file"), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "REPLACE DATA" }));
    expect(await screen.findByText(/file is not valid JSON/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "EXIT" })).toBeEnabled();
    expect(screen.getByRole("switch", { name: /Sound effects/ })).toBeEnabled();
    expect((await settingsRepo.get()).sound.sfx).toBe(false);
  });

  it("asks before replacing local data, cancels safely and disarms a pending wipe", async () => {
    await settingsRepo.set("sound", { ambient: false, sfx: false });
    render(<Settings />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Stroop" })).toHaveAttribute("aria-pressed", "true"));
    fireEvent.click(screen.getByRole("button", { name: "WIPE ALL DATA" }));
    const backup = Object.assign(new File([], "empty.json"), {
      text: async () => JSON.stringify({ app: "cortex-deck", version: 1, runs: [], settings: [] }),
    });
    const chooseFile = () => fireEvent.change(screen.getByLabelText("import file"), { target: { files: [backup] } });
    chooseFile();
    expect(screen.getByRole("button", { name: "WIPE ALL DATA" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "CANCEL" }));
    expect(await db.settings.count()).toBe(1);
    chooseFile();
    fireEvent.click(screen.getByRole("button", { name: "REPLACE DATA" }));
    expect(await screen.findByText("imported 0 runs")).toBeInTheDocument();
    expect(await db.settings.count()).toBe(0);
  });
});
