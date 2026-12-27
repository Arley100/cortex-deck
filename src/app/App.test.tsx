import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { App } from "./App";

describe("App shell", () => {
  it("renders the title and all six drill cards with status chips", async () => {
    render(<App />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("CORTEX·DECK");
    expect(await screen.findByText("N-Back")).toBeInTheDocument();
    for (const name of ["Stroop", "Sequence", "Math Sprint", "Reaction", "Go / No-Go"]) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: /64s N-Back/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /33s Go \/ No-Go/ })).toBeInTheDocument();
    // with an empty database every drill is calibrating
    expect(await screen.findAllByText("calibrating: 0/3")).toHaveLength(6);
  });
});
