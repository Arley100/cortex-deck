import { useCallback, useEffect, useRef, useState } from "react";

interface Cancellable {
  cancel: () => void;
}

/**
 * All six drills use this handle. Background timers can be throttled and
 * stimuli can go unseen. Discard that round before it can affect a baseline.
 */
export function useRunHandle(active: boolean, onInterrupt: () => void) {
  const ref = useRef<Cancellable | null>(null);
  const [interrupted, setInterrupted] = useState(false);

  const setHandle = useCallback((handle: Cancellable | null) => {
    ref.current?.cancel();
    ref.current = handle;
    if (handle) setInterrupted(false);
  }, []);

  useEffect(() => () => setHandle(null), [setHandle]);

  useEffect(() => {
    if (!active) return;
    const interrupt = () => {
      if (!ref.current) return;
      setHandle(null);
      setInterrupted(true);
      onInterrupt();
    };
    const checkVisibility = () => {
      if (document.hidden) interrupt();
    };
    document.addEventListener("visibilitychange", checkVisibility);
    window.addEventListener("pagehide", interrupt);
    checkVisibility();
    return () => {
      document.removeEventListener("visibilitychange", checkVisibility);
      window.removeEventListener("pagehide", interrupt);
    };
  }, [active, onInterrupt, setHandle]);

  return { setHandle, interrupted };
}
