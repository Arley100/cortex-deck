import type { ReactNode } from "react";
import { DeckIcon } from "./DeckIcons";
import { GlitchText } from "./GlitchText";
import { sound } from "../audio/engine";
import { useAppStore } from "../app/store";

function Toggle({
  on,
  label,
  onClick,
  children,
}: {
  on: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  const busy = useAppStore((s) => s.replacingData);
  return (
    <button
      type="button"
      disabled={busy}
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={onClick}
      className="audio-toggle flex h-10 items-center justify-center gap-2 rounded-lg border px-3 font-mono text-xs tracking-widest transition active:scale-95"
      style={{
        color: on ? "var(--color-cyan)" : "var(--color-muted)",
        borderColor: on
          ? "color-mix(in srgb, var(--color-cyan) 45%, transparent)"
          : "var(--color-edge)",
        background: on ? "color-mix(in srgb, var(--color-cyan) 9%, transparent)" : "transparent",
      }}
    >
      {children}
    </button>
  );
}

/** Keep navigation out of a timed round. */
export function TopBar() {
  const prefs = useAppStore((s) => s.soundPrefs);
  const setPref = useAppStore((s) => s.setSoundPref);

  const home = useAppStore((s) => s.screen.name === "home");
  const navigate = useAppStore((s) => s.navigate);

  return (
    <header className="deck-header">
      {home ? (
        <h1 className="wordmark">
          <svg viewBox="0 0 38 38" width="36" height="36" aria-hidden="true" fill="none" strokeLinejoin="round" strokeWidth="2.4">
            <path d="m2 25 17 9 17-9" stroke="#867aff" />
            <path d="m2 18 17 9 17-9" stroke="#609bff" />
            <path d="M2 11 19 2l17 9-17 9Z" stroke="#56e4ef" fill="#31e7ef" fillOpacity=".2" />
          </svg>
          <GlitchText text="CORTEX·DECK" once>CORTEX<span className="text-cyan">·</span>DECK</GlitchText>
        </h1>
      ) : (
        <span className="flex items-center gap-2 text-sm text-muted">
          <DeckIcon name="lock" size={16} />On-device
        </span>
      )}
      {home && (
        <nav aria-label="More" className="deck-links">
          <button type="button" className="deck-nav" onClick={() => { sound.play("tap", "menu"); navigate({ name: "prepost" }); }}>
            <DeckIcon name="prepost" size={17} />Pre / Post
          </button>
          <button type="button" className="deck-nav" onClick={() => { sound.play("tap", "menu"); navigate({ name: "settings" }); }}>
            <DeckIcon name="settings" size={19} />Settings
          </button>
        </nav>
      )}
      {sound.supported && (
        <div className="flex gap-2">
          <Toggle
            on={prefs.ambient}
            label="Drone: ambient sound"
            onClick={() => setPref("ambient", !prefs.ambient)}
          >
            <span
              aria-hidden="true"
              className={`flex h-3 items-end gap-[2px] ${prefs.ambient ? "breathe" : ""}`}
            >
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={`w-[2px] bg-current ${prefs.ambient ? "eq-bar" : ""}`}
                  style={{
                    height: prefs.ambient ? "100%" : "35%",
                    animationDelay: `${i * 0.18}s`,
                  }}
                />
              ))}
            </span>
            <span>Drone</span>
          </Toggle>
          <Toggle
            on={prefs.sfx}
            label="SFX: sound effects"
            onClick={() => {
              setPref("sfx", !prefs.sfx);
              // confirms the switch audibly only when turning sound on
              if (!prefs.sfx) sound.play("toggle", "menu");
            }}
          >
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M1 4.5h2.2L6 2v8L3.2 7.5H1z" fill="currentColor" />
              {prefs.sfx ? (
                <path d="M8 4c.8.9.8 3.1 0 4M9.6 2.6c1.6 1.8 1.6 5 0 6.8" stroke="currentColor" strokeLinecap="round" />
              ) : (
                <path d="M8 4.2l3 3.6M11 4.2l-3 3.6" stroke="currentColor" strokeLinecap="round" />
              )}
            </svg>
            <span>SFX</span>
          </Toggle>
        </div>
      )}
    </header>
  );
}
