import type { DrillId } from "../engine/types";

const icons = {
  nback: Array.from({ length: 9 }, (_, i) => (
    <rect key={i} x={3 + (i % 3) * 8} y={3 + Math.floor(i / 3) * 8} width="5.5" height="5.5" rx="1.3"
      strokeWidth="1.45" fill="currentColor" fillOpacity={i === 4 || i === 2 ? 1 : 0.09} />
  )),
  stroop: <g fill="currentColor" fillOpacity=".23">
    <circle cx="14" cy="9.5" r="7" /><circle cx="9" cy="18" r="7" /><circle cx="19" cy="18" r="7" />
  </g>,
  sequence: <g fill="currentColor" fillOpacity=".12">
    <path d="M12 3a10 10 0 0 0-9 9h9zM16 25a10 10 0 0 0 9-9h-9zM12 25a10 10 0 0 1-9-9h9z" />
    <path d="M16 3a10 10 0 0 1 9 9h-9z" fillOpacity="1" />
  </g>,
  mathsprint: <path strokeWidth="2.4" d="M3 7.5h9m-4.5-4.5v9M17 7.5h8M4 17l7 7m0-7-7 7m13-6h8m-8 5h8" />,
  reaction: <path fill="currentColor" fillOpacity=".22" strokeWidth="2.3" d="m16 2-13 14h9l-1 10 14-15h-10z" />,
  gonogo: <><circle cx="10.5" cy="10.5" r="8" fill="currentColor" fillOpacity=".3" />
    <rect x="12" y="12" width="13" height="13" rx="2" fill="#14264a" /></>,
  time: <><circle cx="14" cy="14" r="10.5" /><path d="M14 8v7l4 2" /></>,
  faculties: <path d="M4 22V12m7 10V6m7 16V14m6 8V3" strokeWidth="2.8" />,
  prepost: <path d="M11 4H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h5zM17 4h5a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2h-5z" />,
  settings: <path d="M3 7h5m6 0h11M3 21h12m6 0h4M11 4a3 3 0 1 1-.01 0M18 18a3 3 0 1 1-.01 0" />,
  play: <path d="M8 4l16 10L8 24Z" fill="currentColor" />,
  lock: <><rect x="5" y="12" width="18" height="13" rx="3" /><path d="M9 12V8a5 5 0 0 1 10 0v4M14 17v3" /></>,
} satisfies Record<DrillId | "time" | "faculties" | "prepost" | "settings" | "play" | "lock", React.ReactNode>;

export function DeckIcon({ name, size = 20 }: { name: keyof typeof icons; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 28 28" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
      {icons[name]}
    </svg>
  );
}
