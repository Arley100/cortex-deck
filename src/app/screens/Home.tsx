import type { PointerEvent } from "react";
import { sound } from "../../audio/engine";
import { accentVar } from "../../components/accent";
import { Btn } from "../../components/Btn";
import { DeckIcon } from "../../components/DeckIcons";
import { ResetScene } from "../../components/ResetScene";
import { StatusChip } from "../../components/StatusChip";
import { lengths } from "../drillLengths";
import { homeGreeting } from "../../mascot/mood";
import { useAppStore } from "../store";
import { drillStatuses, useDrillStatuses, type DrillStatusRow } from "../useDrillStatuses";

const emptyRows = drillStatuses([]);

/** Feeds the card's existing spotlight gradient with the pointer position. */
function trackSpotlight(e: PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
}

function DrillCard({ row, index, loading }: { row: DrillStatusRow; index: number; loading: boolean }) {
  const navigate = useAppStore((s) => s.navigate);
  const unavailable = useAppStore((s) => s.historyUnavailable);
  return (
    <button
      type="button"
      onClick={() => {
        sound.play("tap", "menu");
        navigate({ name: "drill", id: row.id });
      }}
      onPointerMove={trackSpotlight}
      className="glass spotlight rise drill-card group"
      style={{ ["--c" as string]: accentVar[row.accent], ["--d" as string]: `${60 + index * 35}ms` }}
    >
      <span className="flex w-full items-center justify-between gap-1">
        <span className="drill-icon"><DeckIcon name={row.id} size={28} /></span>
        <span className="flex items-center gap-1.5 font-mono text-xs text-muted">
          <DeckIcon name="time" size={15} />{lengths[row.id]}
        </span>
      </span>
      <span className="mt-3 text-lg leading-tight font-bold tracking-tight sm:text-[1.4rem]">{row.name}</span>
      <span className="mt-0.5 text-sm text-muted first-letter:uppercase sm:text-base">
        {row.faculty}{row.id === "nback" && row.last10.length > 0 ? ` · ${row.variant}` : ""}
      </span>
      <span className="mt-auto flex w-full items-center justify-between pt-3">
        {loading ? <span className="text-xs text-muted">Loading history…</span> : unavailable ? <span className="text-xs text-muted">History unavailable</span> : <StatusChip status={row.status} />}
        <span className="hidden text-[var(--c)] opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100 sm:block">
          <DeckIcon name="play" size={16} />
        </span>
      </span>
    </button>
  );
}

function Today({ rows }: { rows: DrillStatusRow[] }) {
  const comparisons = rows.flatMap(({ status }) =>
    status.kind === "ready" && status.today ? [status.today] : [],
  );
  return (
    <section aria-label="Today" className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
      <p>{homeGreeting(rows).line}</p>
      {comparisons.length > 0 && (
        <dl className="flex gap-4">
          {(["above", "at", "below"] as const).map((kind) => (
            <div key={kind} className="flex flex-row-reverse items-baseline gap-1">
              <dt>{kind}</dt><dd className="font-mono text-fg">{comparisons.filter((t) => t === kind).length}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export function Home() {
  const navigate = useAppStore((s) => s.navigate);
  const unavailable = useAppStore((s) => s.historyUnavailable);
  const rows = useDrillStatuses();
  const writeFailed = useAppStore((s) => s.storageUnavailable);
  return (
    <>
      <section className="reset-banner rise" aria-labelledby="reset-heading">
        <ResetScene />
        <div className="reset-copy relative">
          <p className="flex items-center gap-2 font-mono text-xs font-semibold tracking-[.16em] text-cyan uppercase">
            <DeckIcon name="time" size={17} />{lengths.gonogo} · Go / No-Go
          </p>
          <h2 id="reset-heading" className="mt-3 text-[clamp(2.1rem,5vw,3.5rem)] leading-none font-bold tracking-[-.05em]">
            Quick reset
          </h2>
          <p className="mt-3 max-w-[22rem] text-base leading-snug text-ice sm:text-lg">
            Take a break from scrolling. Play one round, then start your task.
          </p>
          <Btn solid className="mt-6" onClick={() => navigate({ name: "drill", id: "gonogo", resetTask: "" })}>
            <DeckIcon name="play" size={17} />Start reset
          </Btn>
        </div>
      </section>

      <div className="mt-6 mb-3 flex items-center justify-between gap-2 sm:mt-8 sm:mb-4">
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Practice drills</h2>
        <button type="button" className="deck-nav text-cyan" onClick={() => { sound.play("tap", "menu"); navigate({ name: "faculties" }); }}>
          <DeckIcon name="faculties" size={17} />My baselines
        </button>
      </div>
      {(unavailable || writeFailed) && (
        <p role="status" className="mb-4 text-sm text-amber">Local storage had a problem. You can play, but changes may not be saved.</p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3" aria-busy={!rows}>
        {(rows ?? emptyRows).map((row, i) => <DrillCard loading={!rows} key={row.id} row={row} index={i} />)}
      </div>
      {rows && !unavailable && rows.some((r) => r.last10.length) && <Today rows={rows} />}

      <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-edge pt-4 text-sm text-muted">
        <span className="flex items-center gap-2"><DeckIcon name="lock" size={16} />On this device only</span>
        <span>Three runs set a baseline for each drill and difficulty.</span>
      </footer>
    </>
  );
}
