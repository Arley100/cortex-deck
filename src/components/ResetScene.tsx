import { createRng } from "../engine/rng";
import { Pip } from "../mascot/Pip";

// A fixed star chart and lake reflections keep the view still during a reset.
const rng = createRng(146);
const stars = Array.from({ length: 160 }, () => ({
  x: Math.round(rng() * 900),
  y: Math.round(rng() * 168),
  r: (0.3 + rng() ** 3 * 1.1).toFixed(1),
}));
const reflections = Array.from({ length: 150 }, () => {
  const y = Math.round(rng() * 96);
  return {
    y: y + 204,
    x: Math.round(522 + (rng() - 0.5) * (120 + y * 5)),
    width: Math.round(4 + rng() * (40 + y * 0.45)),
  };
});

// Group tiny marks into paths rather than mounting hundreds of SVG nodes.
const starPath = stars.map(({ x, y, r }) =>
  `M${x} ${y}m-${r} 0a${r} ${r} 0 1 0 ${2 * Number(r)} 0a${r} ${r} 0 1 0 -${2 * Number(r)} 0`
).join("");
const ripples = Array.from({ length: 6 }, (_, group) =>
  reflections.filter((_, i) => i % 6 === group).map(({ x, y, width }) => `M${x} ${y}h${width}`).join(""),
);

function Landscape() {
  return (
    <svg viewBox="0 0 900 300" fill="none" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id="dusk" cx=".6" cy=".7" r=".66" gradientTransform="translate(0 -.49) scale(1 1.7)">
          <stop stopColor="#ff9e94" />
          <stop offset=".18" stopColor="#b85cb9" />
          <stop offset=".44" stopColor="#644cc0" />
          <stop offset=".75" stopColor="#243579" />
          <stop offset="1" stopColor="#111b41" />
        </radialGradient>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#fff4c2" />
          <stop offset=".42" stopColor="#ffb99f" />
          <stop offset="1" stopColor="#fa79af" />
        </linearGradient>
        <linearGradient id="lake" x2="0" y2="1">
          <stop stopColor="#b181e5" />
          <stop offset=".2" stopColor="#634ab9" />
          <stop offset=".62" stopColor="#283477" />
          <stop offset="1" stopColor="#101b3d" />
        </linearGradient>
        <clipPath id="sun-mask">
          <path d="M430 36h200v79H430z M430 117h200v10H430z M430 130h200v9H430z M430 143h200v8H430z M430 156h200v7H430z M430 169h200v6H430z M430 182h200v6H430z" />
        </clipPath>
        <path id="pine" d="M0 0l-4 15 2-1-6 13 4-2-8 15 5-2-9 16 6-2-10 18 17-4v9h6v-9l17 4-10-18 6 2-9-16 5 2-8-15 4 2-6-13 2 1z" />
        <path id="star" d="M0 -7Q0 0 6 0Q0 0 0 7Q0 0 -6 0Q0 0 0 -7" fill="#fff8eb" />
      </defs>
      <path fill="url(#dusk)" d="M0 0h900v300H0z" />
      <path d={starPath} fill="#e3eaff" opacity=".78" />
      <g stroke="#b6bfff" strokeWidth=".7" opacity=".23">
        <circle cx="540" cy="132" r="102" />
        <circle cx="540" cy="132" r="123" />
        <path d="M284 44 352 65 396 36 448 55M790 64 835 36 886 52" />
      </g>
      <use href="#star" x="396" y="36" /><use href="#star" x="761" y="48" />
      <use href="#star" x="652" y="98" /><use href="#star" x="352" y="65" />
      <circle cx="540" cy="132" r="76" fill="url(#sun)" clipPath="url(#sun-mask)" />
      <path stroke="#ffe4ed" strokeWidth="1.4" d="M408 120h68m-33 6h49m111 5h75m-69 4h41m-171 18h19m134-7h64" opacity=".55" />
      <path fill="#7950ab" d="M0 176 318 98 397 142l25-8 50 28 22-4 46 22 36-19 17 3 80-49 102 48 125-46v95H0Z" />
      <path fill="#503e98" d="M0 137 252 82 385 148l53 12 26 21 38 9 7 16H0Zm546 69 29-20 39-14 40-31 46 8 95-61 105 76v53Z" />
      <path fill="#ad6cc1" d="m252 82 133 66 53 12 26 21-43-17-53-5-38-34 1 14Zm414 37-58 43 17-8 22-9Z" />
      <path fill="#283779" d="M0 110 245 90 332 138l22-4 65 48 66 18 24 8H0Zm567 95 103-33 22-21 24 2 95-30 89 42v62Z" />
      <path fill="url(#lake)" d="M0 202h900v98H0z" />
      {ripples.map((path, i) => (
        <path key={i} d={path} opacity={.15 + .06 * i} stroke={i % 3 ? "#ffd1cc" : "#aeadff"} strokeWidth={1 + .12 * i} />
      ))}
      <path fill="#192661" d="M0 168 245 124 340 173l21-3 36 21 38 6 36 13-101 6L0 224Zm619 43 36-15 99-20 79-41 67-16v108Z" />
      <g fill="#101b42">
        <path d="M0 195 248 149 356 202l38 11 26 16L0 255Zm607 39 36-9 80-8 177-59v84Z" />
        {[297,322,346,362,372,382,782,809,828,845,865,883].map((x, i) => (
          <use key={x} href="#pine" transform={`translate(${x} 214) scale(${0.38 + (i % 5) * 0.09}) translate(0 -73)`} />
        ))}
      </g>
      <g fill="#080f26">
        <path d="M0 206 275 210l96 35 37 2 102 53H0Zm449 94 50-16 31 1 52-30 24 1 25-13 75-2 61-23 53-4 80-30v116Z" />
        <path d="m524 287 58-32 24 1 25-13 75-2 61-23-46 27-86 4-18 11-28 1Z" fill="#533c8c" />
        <use href="#pine" transform="translate(790 143) scale(1.1)" />
        <use href="#pine" transform="translate(823 96) scale(1.8)" />
        <use href="#pine" transform="translate(870 53) scale(2.2)" />
        <use href="#pine" transform="translate(898 87) scale(1.7)" />
        <use href="#pine" transform="translate(378 193) scale(.8)" />
        <use href="#pine" transform="translate(330 138) scale(1.4)" />
      </g>
    </svg>
  );
}

// Position Pip's feet on the ledge in landscape coordinates, even when cropped.
export function ResetScene() {
  return (
    <div className="reset-scene">
      <Landscape />
      <Pip mood="wave" size={122} className="absolute top-[29%] left-[68%] h-auto w-[14%]" />
    </div>
  );
}
