import { useEffect, useState } from "react";
import { useAppStore } from "../store";
import { resetSeconds } from "../drillLengths";
import { Btn } from "../../components/Btn";
import { DeckIcon } from "../../components/DeckIcons";

/** Only the current screen holds the task. It never enters a run or backup. */
export function ResetPlan({ task }: { task: string }) {
  const navigate = useAppStore((s) => s.navigate);
  return (
    <label className="flex w-full flex-col gap-2 border-t border-edge pt-4 text-left text-base">
      <span>When this ends, I’ll… <span className="text-sm text-muted">(optional)</span></span>
      <input
        type="text"
        autoComplete="off"
        spellCheck={false}
        maxLength={100}
        placeholder="Write one sentence"
        value={task}
        onChange={(e) => navigate({ name: "drill", id: "gonogo", resetTask: e.target.value })}
        className="w-full rounded-lg border border-edge bg-bg/60 px-3 py-3 text-base placeholder:text-muted"
      />
      <span className="text-xs text-muted">Cleared on return to the deck.</span>
    </label>
  );
}

export function Focus({ task, pause }: { task: string; pause?: boolean }) {
  const navigate = useAppStore((s) => s.navigate);
  const [resting, setResting] = useState(!!pause);
  useEffect(() => {
    if (!resting) return;
    // Let the person look away or switch tabs. No alert or requirement to return.
    const timer = window.setTimeout(() => setResting(false), resetSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [resting]);
  return (
    <section className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-6 text-center">
      <div aria-hidden="true" className="focus-orb" />
      <div aria-live="polite">
        <p className="mb-4 font-mono text-sm tracking-widest text-cyan uppercase">
          {resting ? `Quiet break · ${resetSeconds}s` : "Your next step"}
        </p>
        <h1 className="text-3xl leading-tight font-bold text-balance wrap-anywhere sm:text-4xl">
          {resting ? "Look away from the screen." : task || "Start one small part of your task."}
        </h1>
        <p className="mt-4 text-lg text-muted">
          {resting ? "Rest your eyes. There’s no score to check." : "Switch to your work now. You can close this tab."}
        </p>
      </div>
      {resting ? (
        <Btn accent="muted" onClick={() => setResting(false)}>Start my task now</Btn>
      ) : (
        <button type="button" className="deck-nav text-muted" onClick={() => navigate({ name: "home" })}>
          <DeckIcon name="nback" size={17} />Back to deck
        </button>
      )}
    </section>
  );
}
