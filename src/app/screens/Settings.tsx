import { useEffect, useRef, useState, type ReactNode } from "react";
import { sound } from "../../audio/engine";
import { Btn } from "../../components/Btn";
import { GlitchText } from "../../components/GlitchText";
import { DRILLS } from "../../drills/registry";
import type { DrillId } from "../../engine/types";
import { exportBundle, importBundle, serializeBundle, wipeData } from "../../storage/exportImport";
import { localDate } from "../../storage/localDate";
import { settingsRepo } from "../../storage/settingsRepo";
import { useAppStore } from "../store";

function Section({ title, children, accent }: { title: string; children: ReactNode; accent?: string }) {
  return (
    <section
      className="glass hud-corners rise rounded-xl p-4"
      style={accent ? { ["--c" as string]: accent } : undefined}
    >
      <h2 className="mb-3 font-mono text-sm font-semibold tracking-wider text-ice">{title}</h2>
      {children}
    </section>
  );
}

function Switch({
  on,
  label,
  detail,
  onChange,
}: {
  on: boolean;
  label: string;
  detail: string;
  onChange: (on: boolean) => void;
}) {
  const busy = useAppStore((s) => s.replacingData);
  return (
    <button
      type="button"
      role="switch"
      disabled={busy}
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex w-full items-start justify-between gap-4 py-2 text-left"
    >
      <span>
        <span className="block text-base font-semibold">{label}</span>
        <span className="mt-0.5 block text-sm leading-relaxed text-muted">{detail}</span>
      </span>
      <span
        aria-hidden="true"
        className="relative mt-1 h-6 w-11 shrink-0 rounded-full border transition-colors"
        style={{
          borderColor: on ? "var(--color-cyan)" : "var(--color-edge)",
          background: on ? "color-mix(in srgb, var(--color-cyan) 22%, transparent)" : "var(--color-panel)",
        }}
      >
        <span
          className="absolute top-[3px] h-4 w-4 rounded-full transition-all"
          style={{
            left: on ? 22 : 3,
            background: on ? "var(--color-cyan)" : "var(--color-muted)",
            boxShadow: on ? "0 0 10px var(--color-cyan)" : "none",
          }}
        />
      </span>
    </button>
  );
}

// Media playback can interrupt another app. Only change it after an explicit
// choice and keep the route out of preferences and backups.
function SoundCheck({ enabled, busy }: { enabled: boolean; busy: boolean }) {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  const [media, setMedia] = useState(session?.type === "playback");
  const [failed, setFailed] = useState(false);
  if (!sound.supported) return <p role="status">Audio is unavailable in this browser.</p>;
  const route = (on: boolean) => {
    if (!session) return;
    try {
      session.type = on ? "playback" : "auto";
      setMedia(session.type === "playback");
      setFailed(session.type !== (on ? "playback" : "auto"));
    } catch {
      setFailed(true);
    }
  };
  return (
    <div className="mt-2 flex flex-col gap-2">
      <Btn disabled={!enabled || busy} onClick={() => sound.play("good", "menu")} sfx={null}>
        Test sound
      </Btn>
      <p className="text-sm text-muted">
        {enabled
          ? "Listen for two notes. If silent, check Silent Mode, media volume and Bluetooth output."
          : "Turn on sound effects to hear the test."}
      </p>
      {session && (session.type === "auto" || session.type === "playback") && (
        <Switch on={media} onChange={route} label="Use media playback"
          detail="Try this if effects are silent. It may pause other audio. Resets on reload." />
      )}
      {failed && <p role="status" className="text-sm text-amber">This browser could not change audio mode.</p>}
    </div>
  );
}

export function Settings() {
  const navigate = useAppStore((s) => s.navigate);
  const bumpRuns = useAppStore((s) => s.bumpRuns);
  const soundPrefs = useAppStore((s) => s.soundPrefs);
  const setSoundPref = useAppStore((s) => s.setSoundPref);
  const loadSoundPrefs = useAppStore((s) => s.loadSoundPrefs);
  const unavailable = useAppStore((s) => s.storageUnavailable);
  const [battery, setBattery] = useState<DrillId[]>([]);
  const [pendingImport, setPendingImport] = useState<File | null>(null);
  const busy = useAppStore((s) => s.replacingData);
  const setBusy = (replacingData: boolean) => useAppStore.setState({ replacingData });
  const [message, setMessage] = useState<string | null>(null);
  const [wipeArmed, setWipeArmed] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void settingsRepo.get().then((s) => setBattery(s.batteryDrills)).catch(() => {
      setMessage("Could not read your settings.");
    });
  }, []);

  const toggleBattery = (id: DrillId) => {
    setWipeArmed(false);
    sound.play("tap", "menu");
    const next = battery.includes(id)
      ? battery.filter((b) => b !== id)
      : [...battery, id];
    setBattery(next);
    if (next.length === 3) {
      void settingsRepo.set("batteryDrills", next).then(
        () => setMessage("Saved for your next session."),
        () => setMessage("Could not save your selection."),
      );
    } else {
      setMessage("pick exactly 3 drills for the battery");
    }
  };

  const doExport = async () => {
    setWipeArmed(false);
    const json = serializeBundle(await exportBundle());
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cortex-deck-export-${localDate()}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage("export downloaded");
  };

  const doImport = async (file: File) => {
    setBusy(true);
    setPendingImport(null);
    try {
      const result = await importBundle(await file.text());
      bumpRuns();
      setBattery((await settingsRepo.get()).batteryDrills);
      await loadSoundPrefs();
      setMessage(`imported ${result.runs} runs`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "import failed");
    } finally {
      setBusy(false);
    }
  };

  const doWipe = async () => {
    if (!wipeArmed) {
      setWipeArmed(true);
      return;
    }
    setBusy(true);
    setWipeArmed(false);
    try {
      await wipeData();
      bumpRuns();
      setBattery((await settingsRepo.get()).batteryDrills);
      await loadSoundPrefs();
      setMessage("all data wiped");
    } catch {
      setMessage("Could not finish clearing data.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            sound.play("tap", "menu");
            navigate({ name: "home" });
          }}
          className="flex min-h-11 items-center gap-2 font-mono text-sm tracking-wider text-muted transition hover:text-fg active:scale-95"
        >
          EXIT
        </button>
        <h1 className="font-mono text-lg font-extrabold tracking-[0.12em]">
          <GlitchText text="SETTINGS" />
        </h1>
      </div>
      <div className="hud-rule mb-6" />

      <div className="flex flex-col gap-5">
        {unavailable && (
          <p role="status" className="text-sm text-amber">
            Local storage may be unavailable. Changes might not be saved.
          </p>
        )}
        <Section title="SOUND">
          <Switch
            on={soundPrefs.sfx}
            label="Sound effects"
            detail="Soft ticks and tones that acknowledge your taps and results. They never announce a stimulus, so timing and memory scores stay comparable with silent runs."
            onChange={(on) => {
              setSoundPref("sfx", on);
              if (on) sound.play("toggle", "menu");
            }}
          />
          <SoundCheck enabled={soundPrefs.sfx} busy={busy} />
          <div className="my-1 h-px bg-edge" />
          <Switch
            on={soundPrefs.ambient}
            label="Ambient drone"
            detail="A low hum with a 6 Hz left/right offset and slow swells about every 11 seconds. The stereo effect is easiest to hear on headphones."
            onChange={(on) => setSoundPref("ambient", on)}
          />
        </Section>

        <Section title="PRE/POST BATTERY (PICK 3)" accent="var(--color-violet)">
          <p className="mb-3 text-sm text-muted" role="status">
            {battery.length === 3
              ? "These drills apply to new sessions. A session in progress keeps its original drills."
              : `${battery.length} selected. Choose exactly 3 to save.`}
          </p>
          <div className="flex flex-wrap gap-2">
            {DRILLS.map((d) => {
              const id = d.definition.id;
              const on = battery.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  disabled={busy}
                  onClick={() => toggleBattery(id)}
                  className="min-h-11 rounded-lg border px-3 py-2 font-mono text-sm transition active:scale-95"
                  style={{
                    borderColor: on ? "var(--color-cyan)" : "var(--color-edge)",
                    color: on ? "var(--color-cyan)" : "var(--color-muted)",
                    background: on ? "color-mix(in srgb, var(--color-cyan) 10%, transparent)" : "transparent",
                  }}
                >
                  {d.definition.name}
                </button>
              );
            })}
          </div>
        </Section>

        <Section title="DATA">
          <p className="mb-4 text-sm leading-relaxed text-muted">
            Runs and settings live in this browser. Export saves a JSON backup.
            Import replaces all saved runs and settings.
          </p>
          <div className="flex gap-3">
            <Btn
              disabled={busy}
              onClick={() => void doExport().catch(() => setMessage("Export failed."))}
              accent="cyan"
              className="flex-1"
            >
              EXPORT
            </Btn>
            <Btn disabled={busy} onClick={() => fileRef.current?.click()} accent="violet" className="flex-1">
              IMPORT
            </Btn>
          </div>
          <input
            ref={fileRef}
            disabled={busy}
            type="file"
            accept="application/json"
            className="hidden"
            aria-label="import file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                setWipeArmed(false);
                setMessage(null);
                setPendingImport(file);
              }
              e.target.value = "";
            }}
          />
          {pendingImport && (
            <div className="mt-3 grid gap-2">
              <p className="text-sm text-fg wrap-anywhere" role="alert">
                Replace all local runs and settings with {pendingImport.name}?
              </p>
              <Btn onClick={() => void doImport(pendingImport)} accent="violet" solid>
                REPLACE DATA
              </Btn>
              <Btn onClick={() => setPendingImport(null)} accent="muted">CANCEL</Btn>
            </div>
          )}
        </Section>

        <Section title="DANGER" accent="var(--color-rose)">
          <Btn
            disabled={busy || !!pendingImport}
            onClick={() => void doWipe()}
            accent="rose"
            solid={wipeArmed}
            className="w-full"
          >
            {wipeArmed ? "CONFIRM WIPE" : "WIPE ALL DATA"}
          </Btn>
          {wipeArmed && (
            <button
              type="button"
              onClick={() => setWipeArmed(false)}
              className="mt-3 min-h-11 w-full font-mono text-sm tracking-widest text-muted hover:text-fg"
            >
              CANCEL
            </button>
          )}
        </Section>

        {busy && <p role="status" className="text-center text-sm text-muted">Updating local data…</p>}
        {!busy && message && (
          <p className="text-center font-mono text-xs text-muted" role="status">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
