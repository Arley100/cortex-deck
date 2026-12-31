import { accentVar } from "../../components/accent";
import { formatValue } from "../../components/format";
import { GlitchText } from "../../components/GlitchText";
import { Sparkline } from "../../components/Sparkline";
import { StatusChip } from "../../components/StatusChip";
import { sound } from "../../audio/engine";
import { useAppStore } from "../store";
import { useDrillStatuses } from "../useDrillStatuses";

export function Faculties() {
  const navigate = useAppStore((s) => s.navigate);
  const rows = useDrillStatuses();
  const unavailable = useAppStore((s) => s.historyUnavailable);

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            sound.play("tap", "menu");
            navigate({ name: "home" });
          }}
          className="flex min-h-11 items-center gap-2 font-mono text-sm tracking-wider text-muted transition hover:text-fg active:scale-95"
        >
          EXIT
        </button>
        <h1 className="font-mono text-lg font-extrabold tracking-[0.12em] text-cyan">
          <GlitchText text="MY BASELINES" />
        </h1>
      </div>
      <div className="hud-rule mb-6" />

      {unavailable && (
        <p role="status" className="mb-4 text-sm text-amber">Local history may be unavailable.</p>
      )}
      <div className="grid gap-3 md:grid-cols-2" aria-busy={!rows}>
        {(rows ?? []).map((row, i) => {
          const color = accentVar[row.accent];
          return (
            <article
              key={row.id}
              className="glass rise relative flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl p-4 sm:p-5"
              style={{ ["--d" as string]: `${i * 60}ms` }}
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-[3px]"
                style={{ background: color, boxShadow: `0 0 12px ${color}` }}
              />
              <div className="min-w-40 flex-1">
                <h2 className="text-lg leading-tight font-bold first-letter:uppercase" style={{ color }}>
                  {row.faculty.replace(" · ", ", ")}
                </h2>
                <div className="mt-1 font-mono text-xs tracking-wider text-muted">
                  {row.name.toUpperCase()}
                  {row.variant !== "default" ? ` · ${row.variant.toUpperCase()}` : ""}
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 font-mono text-base">
                  <div>
                    <dt className="text-xs tracking-wider text-muted">BASELINE</dt>
                    <dd className="font-bold tabular-nums">
                      {row.status.kind === "ready" ? formatValue(row.status.baseline, row.unit) : "·"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs tracking-wider text-muted">TODAY</dt>
                    <dd className="font-bold tabular-nums">{formatValue(row.todayValue, row.unit)}</dd>
                  </div>
                </dl>
                <div className="mt-2">
                  {unavailable
                    ? <span className="text-sm text-muted">History unavailable</span>
                    : <StatusChip status={row.status} />}
                </div>
              </div>
              <Sparkline
                width={100}
                points={row.last10}
                baseline={row.status.kind === "ready" ? row.status.baseline : null}
                higherIsBetter={row.higherIsBetter}
                color={color}
                label={`${row.name}: last ${row.last10.length} runs${
                  row.status.kind === "ready" ? `, baseline ${formatValue(row.status.baseline, row.unit)}` : ""
                }`}
              />
            </article>
          );
        })}
      </div>
      <p className="mt-6 text-center text-sm leading-relaxed text-muted">
        Your first three runs set a baseline for each drill and variant. Today’s latest
        score is compared with the median of up to ten earlier runs. The dashed line
        shows that baseline. Up means better, including faster times in Reaction.
      </p>
    </div>
  );
}
