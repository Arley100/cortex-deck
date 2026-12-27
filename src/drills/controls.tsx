import { useEffect, type MouseEvent, type PointerEvent } from "react";

type Control = "space" | "digits";

export function PlayHint({ interrupted, control }: { interrupted: boolean; control: Control }) {
  return (
    <>
      <span className="mt-2 hidden font-mono text-xs text-muted pointer-fine:block">
        {control === "space" ? "Space to respond" : "Keys 1 to 4 in reading order"}
      </span>
      {interrupted && (
        <span role="status" className="mt-3 block text-sm font-medium text-amber">
          Round interrupted. No score was saved.
        </span>
      )}
    </>
  );
}

/** Only handle shortcuts while playing. Leave text entry and navigation alone. */
export function usePlayKeys(active: boolean, control: Control, respond: (index: number) => void) {
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey ||
          (event.shiftKey && control === "space") || event.isComposing || document.hidden) return;
      const target = event.target;
      if (target instanceof Element && target !== document.body &&
          target !== document.documentElement && !target.closest("[data-play-controls] button")) return;
      if (event.repeat && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        return;
      }
      const keys = control === "space" ? [" "] : ["1", "2", "3", "4"];
      const index = keys.indexOf(event.key);
      if (index < 0) return;
      event.preventDefault();
      if (!event.repeat) respond(index);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, control, respond]);
}

/**
 * Measure a time-critical response at contact. Releasing a held press must
 * never trigger a second response or count against a later stimulus.
 */
export function timedPress(respond: () => void) {
  return {
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (event.button === 0 && event.isPrimary !== false) respond();
    },
    onClick(event: MouseEvent<HTMLButtonElement>) {
      // Native keyboard and assistive clicks have no pointer click count.
      if (event.detail === 0 || !window.PointerEvent) respond();
    },
  };
}
