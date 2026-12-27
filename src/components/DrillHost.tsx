import { useEffect, useRef } from "react";
import type { DrillDefinition, RunMeta, TrialEvent } from "../engine/types";

interface DrillHostProps {
  definition: DrillDefinition;
  variant?: string;
  onComplete: (events: TrialEvent[], meta: RunMeta | undefined) => void;
  onExit: () => void;
}

/**
 * Mounts a drill through its DrillDefinition.run contract and tears it down
 * when the host unmounts.
 */
export function DrillHost({ definition, variant, onComplete, onExit }: DrillHostProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onCompleteRef = useRef(onComplete);
  const onExitRef = useRef(onExit);
  onCompleteRef.current = onComplete;
  onExitRef.current = onExit;

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;
    // each run gets its own container element so a remount (StrictMode, key
    // change) never hands the same node to createRoot twice
    const container = document.createElement("div");
    container.className = "flex flex-1 flex-col";
    host.appendChild(container);
    let cleanup: (() => void) | null = null;
    let mounted = true;
    definition.run({
      container,
      variant,
      complete: (events, meta) => { if (mounted) onCompleteRef.current(events, meta); },
      exit: () => { if (mounted) onExitRef.current(); },
      registerCleanup: (fn) => {
        cleanup = fn;
      },
    });
    return () => {
      mounted = false;
      cleanup?.();
      container.remove();
    };
  }, [definition, variant]);

  return <div ref={containerRef} className="flex flex-1 flex-col" />;
}
