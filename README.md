<div align="center">

# Cortex Deck

**A local-first focus-recovery console.** Six short cognitive drills, honest scoring, and a baseline built only from your own history.

[![CI](https://github.com/Arley100/cortex-deck/actions/workflows/ci.yml/badge.svg)](https://github.com/Arley100/cortex-deck/actions/workflows/ci.yml)
&nbsp;·&nbsp; **[cortexdeck.vercel.app](https://cortexdeck.vercel.app)** &nbsp;·&nbsp; no accounts · no network calls · no analytics

<img src="docs/screenshots/reset-home.webp" alt="Cortex Deck with Pip at sunset, Quick reset and all six practice drills" width="820" />

</div>

---

Finished scrolling and want to start work? Choose **Start reset** and enter a specific next step if you like. Play one 33-second round of Go / No-Go, take a quiet break of the same length, or skip directly to work. The game brings back your next step at the end. There is no score to beat before you leave.

Quick reset uses a regular Go / No-Go round. Its score counts toward that drill's baseline. Quiet breaks and skips produce no score. The optional note lives in memory until you return to the deck or reload the app. Practice mode keeps all six games and replay.

[Why these choices, what the evidence supports and how to test whether you actually start work](docs/reset-evidence.md)

## Contents

1. [How it works](#how-it-works)
2. [How to play](#how-to-play)
3. [Your baseline](#your-baseline)
4. [Meet Pip](#meet-pip)
5. [Pre/Post mode](#prepost-mode)
6. [Sound](#sound)
7. [Design decisions](#design-decisions)
8. [Architecture](#architecture)
9. [Quality](#quality)
10. [What this is not](#what-this-is-not)
11. [Development](#development)
12. [Data and privacy](#data-and-privacy)

## How it works

```mermaid
flowchart LR
    open["Open the app"] --> intro["Pick a drill<br/>read the intro card"]
    intro --> run["Play timed trials<br/>every tap is logged"]
    run --> score["Score<br/>hits, misses,<br/>false alarms, RT"]
    score --> verdict{"Compare with<br/>your baseline"}
    verdict --> results["Results<br/>breakdown and<br/>Pip's reaction"]
    score --> db[("Saved on<br/>this device")]
    db --> median["Baseline<br/>median of your<br/>last 10 runs"]
    median -. "judges the next run" .-> verdict
    median --> chips["Home status chips"]
    median --> faculties["Faculties<br/>sparklines"]
```

- **Each completed run is saved locally when storage is available** with its headline score and full breakdown, tagged by drill and variant (2-back and 3-back are tracked separately).
- **Your baseline** is the median of your last 10 runs of that drill. It appears after 3 runs.
- **Each new run is compared with the baseline from the runs before it**, so a run never counts toward the baseline it is judged against.
- **The home screen** shows how your most recent run today compares to earlier runs of the same drill and difficulty. The game remains playable if local storage is blocked.

## How to play

Every drill opens on an intro card with its rules and parameters. Tap **START** (or **2-BACK** / **3-BACK** for N-Back) when you are ready. **EXIT** leaves at any time; an unfinished run is not saved. Hiding the tab during play cancels that round. Use Space for N-Back, Reaction and Go / No-Go, or 1 to 4 in reading order for the other three games.

| Drill | Trains | What you see | What you do | Ends when |
| --- | --- | --- | --- | --- |
| **N-Back** | working memory | One cell of a 3×3 grid lights for 2.4 s followed by a 260 ms gap. | Tap **MATCH** when the lit cell is the same as the one *N* steps back (2 or 3). Do nothing otherwise. | 24 trials are done. |
| **Stroop** | attention, inhibition | A color word (RED, GREEN, BLUE, AMBER) printed in a different ink about 75% of the time. | Tap the button for the **ink** color, not the word. | 45 seconds are up. |
| **Sequence** | memory span | Four pads flash a pattern, one longer each round. | Watch, then repeat the pattern in order. | You make one wrong tap. |
| **Math Sprint** | processing speed | A sum, difference or product with four answer tiles. | Tap the right answer as fast as you can; chain correct answers into a streak. | 60 seconds are up. |
| **Reaction** | response time | A dark panel that turns green after a random 1.4 to 4 s wait. | Tap the moment it turns green. If you press early, press again to restart that trial. | 5 valid taps are recorded. |
| **Go / No-Go** | response inhibition | A green circle (68% of trials) or a red square (32%). | Tap fast on green. Hold still on red. | 28 trials are done. |

### How each drill is scored

Every drill reports the parts of its score separately. Nothing is folded into one flattering number.

| Drill | Headline | Also reported |
| --- | --- | --- |
| N-Back | accuracy % and d′ | hits, missed matches, false alarms, correct passes |
| Stroop | correct answers | accuracy, wrong answers, answers per minute |
| Sequence | longest chain repeated correctly | span |
| Math Sprint | correct answers | accuracy, wrong answers, best streak |
| Reaction | fastest tap in ms (lower is better) | average, early taps |
| Go / No-Go | accuracy % and d′ | hits, correct stops, taps on red, missed greens, mean go speed |

**d′ (d-prime)** measures how well you tell targets from non-targets, independent of how trigger-happy you are. When a hit or false-alarm rate is exactly 0 or 1, the standard 1/(2N) correction is applied, so a perfect run reports a finite number instead of infinity.

<p align="center">
  <img src="docs/screenshots/nback.webp" alt="N-Back run: glowing cell in a 3x3 glass grid with a segmented trial meter" width="200" />
  <img src="docs/screenshots/stroop.webp" alt="Stroop run: the word GREEN printed in red ink above four colored answer buttons" width="200" />
  <img src="docs/screenshots/sequence.webp" alt="Sequence run: four quadrant pads forming a ring around a hub showing length 1" width="200" />
  <img src="docs/screenshots/mathsprint.webp" alt="Math Sprint run: a subtraction problem, time bar, streak meter and four answer tiles" width="200" />
</p>

## Your baseline

**Comparing older runs.** Reaction and Go / No-Go now measure pointer contact instead of release. Stroop now draws different words and inks with the intended 75% probability, down from 93.75%. History is preserved. A change spanning this update can reflect those mechanics, including an existing Pre/Post session. Use the same input method for comparisons.

| Status chip | Meaning | Rule |
| --- | --- | --- |
| `calibrating: N/3` | Not enough history yet. | Fewer than 3 runs of this drill and variant. |
| `baseline set` | Three runs now establish the median. | The next round will be the first comparison. |
| `no run today` | A baseline exists but you have not played this drill today. | No run since local midnight. |
| `at baseline` | Today's run is in your normal range. | Within ±10% of your baseline. |
| `above baseline` | Today's run is better than usual. | More than 10% better. |
| `below baseline` | Today's run is lower than usual. | More than 10% worse. |

For Reaction, lower is better, so the comparison is inverted: a faster time counts as *above*.

The **My baselines** screen lists all six drills with your baseline, today's value and a sparkline of your last 10 runs. The dashed line is your baseline, and up always means better.

<p align="center">
  <img src="docs/screenshots/faculties.webp" alt="Faculties screen: six cards with baseline, today, status chip and a sparkline with a dashed baseline" width="300" />
</p>

## Meet Pip

<p align="center">
  <img src="docs/screenshots/pip.gif" alt="Animated: Pip, a doll-like character in headphones, haori and hakama, clapping and hopping for a personal best, and raising both fists for a below-baseline run" width="560" />
</p>

Pip is the console's companion. He greets you on the home screen and reacts after practice. In Quick reset he directs you to your next step regardless of the score.

| Your run | Pip | What he says |
| --- | --- | --- |
| Better than every previous run | Claps four times, hops, sparkles | "New personal best. Your previous best was 71%." |
| More than 10% above baseline | Claps three times | "Above your baseline of 66%." |
| Within 10% of baseline | Nods, thumbs up | "Right at your baseline of 66%. Steady." |
| More than 10% below baseline | Raises both fists | "Below your baseline of 6.5 today." |
| Fewer than 3 runs logged | Waves | "Calibrating: 2/3 runs logged." |

He never praises more than the numbers justify. "Below" describes the run, never the person, and a unit test checks every line he can say against the project's banned-wording list.

## Pre/Post mode

Compare scores before and after an activity. Practice, timing and other factors can also explain differences. Pre/Post keeps your original drill order and N-Back difficulty during a session. You can resume after any completed drill in the same browser. Older sessions with unknown N-Back difficulty omit that percentage change.

```mermaid
flowchart LR
    before["Before battery<br/>3 short drills,<br/>duration varies"] --> saved["Session saved<br/>survives reloads"]
    saved --> life["Do the thing<br/>scroll, meet,<br/>deep work"]
    life --> after["After battery<br/>same 3 drills"]
    after --> deltas["Side-by-side<br/>deltas"]
    deltas --> card["PNG share card<br/>drawn in the browser"]
```

The default battery is Stroop (30 s), Reaction (3 trials) and Go/No-Go (20 trials); you can pick any 3 drills in Settings. The result is a plain side by side, for example "Stroop: 31 → 24 correct, −23%", plus a 1200×630 share card. On phones it opens the share sheet; elsewhere it downloads.

<p align="center">
  <img src="docs/screenshots/prepost.webp" alt="Pre/Post intro: three-step indicator, battery drill tags and a start button" width="260" />
  &nbsp;
  <img src="docs/screenshots/share-card.webp" alt="Share card: CORTEX·DECK pre/post session, three drills with before and after values and percent change" width="480" />
</p>

## Sound

All audio is generated in the browser with the Web Audio API: no audio files and no downloads. Both switches are in the top bar and in Settings.

| Channel | Default | What you hear | When it plays |
| --- | --- | --- | --- |
| **SFX** | on | Soft ticks and two-note tones; Pip's claps | Only after your own taps and when results appear |
| **Drone** | off | A low hum with a 6 Hz left-right offset (best on headphones) and slow swells about every 11 seconds | Continuously while switched on |

On a phone or tablet, open **Settings** and tap **Test sound** with sound effects enabled. Listen for two notes. Check media volume, Silent Mode and the selected output if you hear nothing. Where supported, **Use media playback** requests the browser's media route for this page. It can pause another app's audio, so it is opt-in and resets on reload.

Timed answers still count at contact. Browsers can wait until touch release to start sound. A suspended or interrupted audio context retries on the next gesture. Only one cue can wait. Menu taps can wait up to two seconds for audio to start. Game responses expire after 250 ms so an old sound cannot signal a later trial.

## Design decisions

Some choices look odd until you know why they were made.

| Question | Answer |
| --- | --- |
| Why does the background go quiet during a drill? | On drill screens the moving constellation dims, slows down and stops reacting to the pointer, so nothing on screen competes with the stimulus you are responding to. |
| Why is there no sound when the Reaction panel turns green? | A sound at the moment of the stimulus would turn a visual reaction test into an audio one and make times faster. Sounds only acknowledge your taps, so runs with sound on stay comparable with silent ones. |
| Why does the Reaction waiting screen not animate? | Any pulse or rhythm on screen could become a timing cue and encourage early taps. |
| Why didn't Pip clap after my run? | He claps only when the run beats your baseline or your best. Matching your baseline earns a nod; a lower run earns encouragement. |
| Why are my first runs "calibrating"? | A baseline from one or two runs is mostly noise. Three runs is the minimum before comparisons start. |
| Does "below baseline" mean something is wrong? | No. It only means this run scored lower than your recent median. Sleep, time of day and attention vary; the trend across many runs says more than any single day. |
| Why is there no overall score? | Hits, misses and false alarms describe different things. Combining them would hide exactly what you need to see. |
| Why does the Reaction sparkline go up when I got faster? | Every sparkline is drawn so that up means better. For Reaction, better means fewer milliseconds. |
| Do Pre/Post batteries change my baseline? | No. Battery runs are shorter and are stored separately, so they never mix into your full-length baselines. |
| Why does Pip look the way he does? | His shaved, monk-like head and traditional haori and hakama stand for calm, steady practice. The round, soft face and headphones make him friendly and connect him to the focus drone. The tie on his chest glows in the color of his mood. |
| Can I turn the motion off? | Yes. With your system's reduced-motion setting on, the backdrop is a single still frame and every animation settles immediately. |

| Visual element | Purpose |
| --- | --- |
| Deep-navy glass panels | Quiet surfaces that let colored feedback stand out |
| Constellation backdrop that reaches for the pointer | Gives the home screen life without touching the drills |
| Glass shards that trail the mouse and burst on click | Playful feedback on non-drill screens only |
| RGB-split glitch titles | Gives the console its identity on titles and result headlines |
| Clipped-corner buttons and viewfinder brackets | Large, clearly bounded touch targets with a console feel |
| One accent color per drill | Lets you recognize each drill at a glance |

## Architecture

```mermaid
flowchart TB
    subgraph ui["UI (React)"]
        screens["app/screens<br/>Home, Focus, My baselines,<br/>Pre/Post, Settings"]
        drills["drills/*<br/>six DrillDefinitions"]
        components["components<br/>GameShell, Results,<br/>Sparkline, buttons"]
        mascot["mascot<br/>Pip and his reactions"]
    end
    subgraph core["Pure core (unit-tested)"]
        engine["engine<br/>trial scheduler,<br/>timelines, seeded RNG"]
        scoring["scoring<br/>accuracy, d-prime,<br/>streaks, tallies"]
        baseline["baseline<br/>median, deviation,<br/>run verdicts"]
    end
    subgraph effects["State and side effects"]
        store["app/store<br/>Zustand"]
        storage[("storage<br/>Dexie / IndexedDB")]
        audio["audio<br/>Web Audio synth"]
        fx["fx<br/>canvas backdrop"]
        share["share<br/>PNG card renderer"]
    end
    screens --> drills
    drills --> engine
    drills --> scoring
    drills --> components
    components --> mascot
    screens --> store
    components --> store
    store --> baseline
    store --> storage
    mascot --> audio
    screens --> share
    screens --> fx
```

### Lifecycle of one run

```mermaid
sequenceDiagram
    actor You
    participant Drill as Drill component
    participant Engine as engine scheduler
    participant Store as store.recordRun
    participant DB as runsRepo (IndexedDB)
    participant Verdict as classifyRun
    participant Results as Results and Pip
    You->>Drill: START
    Drill->>Engine: declare trials and pacing
    loop every trial
        Engine-->>Drill: stimulus on / off
        You->>Drill: tap (timed with performance.now)
    end
    Engine-->>Drill: done
    Drill->>Store: score(events)
    Store->>DB: previous scores for drill and variant
    DB-->>Store: history
    Store->>Verdict: history, score, higherIsBetter
    Verdict-->>Store: personal best, above, at, below or calibrating
    Store->>DB: save run
    Store-->>Results: verdict
    Results-->>You: headline, breakdown, Pip's reaction
```

| Module | Responsibility | Notes |
| --- | --- | --- |
| `app/` | Shell, state-based routing, Zustand store, screens | The store records runs and computes each run's verdict |
| `drills/` | One folder per drill, each exporting a `DrillDefinition` | Drills declare trials; they never own raw timers |
| `engine/` | Trial scheduler, tracked timelines, seedable RNG | Every timer is cancelled on unmount |
| `scoring/` | Accuracy, d-prime, streaks, tallies | Pure and fully unit-tested |
| `baseline/` | Rolling median, deviation flags, run verdicts | Pure and fully unit-tested |
| `storage/` | Dexie schema with a migration scaffold, runs and settings repos, export/import | All data stays on the device |
| `mascot/` | Pip's SVG, mood animations and verdict-to-reaction mapping | His wording is checked by tests |
| `audio/` | Synthesized sound effects and the ambient drone | No audio files |
| `fx/` | Constellation and shard canvas | Calm mode on drill screens |
| `share/` | Pre/Post share-card renderer | Canvas, fully client-side |
| `components/` | Shared UI: GameShell, Results, buttons, StatusChip, Sparkline | Reused by every screen |

Every drill implements one contract:

```ts
interface DrillDefinition {
  id: DrillId;
  name: string;
  faculty: string;
  variants?: string[];
  run(ctx: DrillContext): void;
  score(events: TrialEvent[]): DrillScore;
}
```

## Quality

| Check | Result |
| --- | --- |
| Unit and component tests (Vitest, React Testing Library) | Run `npm test` for the current checks |
| Type checking | TypeScript strict mode, no errors |
| Lint | ESLint, no warnings |
| CI | Typecheck, lint, tests and build on pushes to main and pull requests |

Every control is reachable by keyboard, and the layout is designed for a 380 px phone first, with desktop as the secondary case.

## What this is not

- **Not a medical device.** It does not detect, assess or treat any condition.
- **Not an intelligence test or booster.** It measures task performance relative to your own history, nothing more.
- **Limited transfer.** Training these drills makes you better at these drills. Transfer to other skills is limited; that is what the research on practiced-task training generally shows.

## Development

```bash
npm install
npm run dev        # Vite dev server on :5173
npm run test       # Vitest, single run
npm run typecheck  # tsc --noEmit (strict)
npm run lint       # ESLint
npm run build      # typecheck and production build
```

**Stack:** Vite · React 18 · TypeScript (strict) · Tailwind CSS 4 · Zustand · Dexie (IndexedDB) · Vitest and React Testing Library. Fonts are self-hosted and bundled with the app. The site deploys to Vercel as a static build.

## Data and privacy

Completed runs and preferences live in IndexedDB for this browser and site origin. Settings can export one JSON backup. Import asks for confirmation and validates the backup before replacing existing data in one transaction. Wipe also asks for confirmation. Task notes are excluded from saved runs, backups and shared cards. The app sends no analytics. Clearing browser storage can remove history.

## Repository

[github.com/Arley100/cortex-deck](https://github.com/Arley100/cortex-deck)
