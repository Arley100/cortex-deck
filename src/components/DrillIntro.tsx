import type { ReactNode } from "react";
import { resetSeconds } from "../app/drillLengths";
import { ResetPlan } from "../app/screens/Focus";
import { useAppStore } from "../app/store";
import { DeckIcon } from "./DeckIcons";
import { accentVar, type Accent } from "./accent";

interface DrillIntroProps {
  accent: Accent;
  glyph: string;
  /** short parameter tags, e.g. "24 trials" */
  specs: string[];
  children: ReactNode;
  actions: ReactNode;
}

/** Shared intro card every drill shows before its first trial. */
export function DrillIntro({ accent, glyph, specs, children, actions }: DrillIntroProps) {
  const color = accentVar[accent];
  const screen = useAppStore((s) => s.screen);
  const navigate = useAppStore((s) => s.navigate);
  if (screen.name === "drill" && screen.resetTask !== undefined) {
    const task = screen.resetTask.trim();
    return (
      <div className="glass hud-corners rise flex w-full flex-col items-center gap-4 rounded-2xl p-5 text-center sm:p-7">
        <div className="flex items-center gap-2 text-cyan">
          <DeckIcon name="gonogo" size={26} />
          <h1 className="text-2xl font-bold">Quick reset</h1>
        </div>
        <div className="font-mono text-xs tracking-widest text-muted uppercase">{specs[0]} · {resetSeconds} seconds</div>
        <p className="max-w-xs leading-relaxed">{children}</p>
        <ResetPlan task={screen.resetTask} />
        <div className="reset-start w-full">{actions}</div>
        <div className="flex w-full flex-wrap justify-around gap-x-2">
          <button className="deck-nav text-ice" type="button" onClick={() => navigate({ name: "focus", task, pause: true })}>
            Quiet break · {resetSeconds}s
          </button>
          <button className="deck-nav text-cyan" type="button" onClick={() => navigate({ name: "focus", task })}>
            Skip to work
          </button>
        </div>
      </div>
    );
  }
  return (
    <div
      className="glass hud-corners rise flex w-full flex-col items-center gap-5 rounded-2xl px-5 py-7 text-center"
      style={{ ["--c" as string]: color }}
    >
      <div
        aria-hidden="true"
        className="relative flex h-20 w-20 items-center justify-center rounded-full text-3xl"
        style={{
          color,
          background: `radial-gradient(circle, color-mix(in srgb, ${color} 22%, transparent), transparent 70%)`,
          boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 40%, transparent), 0 0 40px -6px ${color}`,
        }}
      >
        <span className="absolute inset-2 rounded-full border border-dashed opacity-40" style={{ borderColor: color }} />
        {glyph}
      </div>
      <div className="font-mono text-xs tracking-[0.3em] text-muted">HOW IT WORKS</div>
      <p className="max-w-xs text-base leading-relaxed text-fg/85">{children}</p>
      <ul className="flex flex-wrap justify-center gap-2" aria-label="drill parameters">
        {specs.map((s) => (
          <li
            key={s}
            className="rounded-sm border px-2 py-0.5 font-mono text-xs tracking-widest uppercase"
            style={{
              color,
              borderColor: `color-mix(in srgb, ${color} 35%, transparent)`,
            }}
          >
            {s}
          </li>
        ))}
      </ul>
      <div className="mt-1 flex flex-wrap justify-center gap-3">{actions}</div>
    </div>
  );
}
