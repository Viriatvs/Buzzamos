# Buzz’a-mos | Game design and delivery plan

**Status** · Planning only. The source of requirements is [Buzz’a-mos development brief](./Buzz-a-mos_Development_Prompt.md). This document proposes how to build and verify it. No implementation, question authoring or asset production has started.

**The pitch** · Open a browser on the biggest screen in the room. Scan a code, draw a face and press Ready. Your drawing walks onto a pixel-art stage. Gabriel welcomes the contestants, the band plays the opening sting and everyone looks up from their phones. By the final, every point you earned buys time on your own clock.

## 1. What to build first

Build **one beautifully presented, playable match on a real TV with two real phones** before extending the full rules catalogue. The first demonstration should already feel like a party game. It should include the join experience, a little animation, perceptible feedback, one score reversal, a working elimination final and a reason to press Play Again.

| First playable match | Full V1 commitment |
|---|---|
| One shared browser, 2–4 people, free-for-all, LAN | Multiple isolated rooms, 2–8 individuals or 2–4 teams of up to 4, LAN and hosted |
| Draw or choose a default face, ready up, two short rounds | Full avatar editor, team assignment, configurable rounds and validated randomization |
| Point Builder → Fastest Finger → Time Bank → podium | All 14 regular modes, mandatory Time Bank, individual and team results |
| One polished studio, Gabriel’s entrance and reactions, short audio cues | Complete show transitions, distinct mode props, music, countdowns, reactions and accessibility |
| Small reviewed bilingual pack for a controlled demonstration, visible inventory limit | At least 300 original verified bilingual records, dedicated special content, images, authoring and provenance |
| Host refresh, controller reconnect, pause, replay without repeats | Recovery with device replacement, durable history, failure recovery, full browser and load suite |

This is a sequencing decision. A successful demonstration still leaves the entire right column as release work. Integrate both languages, clock testing, private data filtering and reduced motion from the first match. They affect too many screens to retrofit cheaply.

### Reading the brief

- **Keep the social contract.** The TV tells the story. A player should be able to answer by feel after learning the four button positions. Anything that forces everyone to read a phone during a question takes attention away from the party.
- **Keep the requested stack.** React is a good fit for large readable questions, menus and accessible controls. Isolate animation work so a busy celebration cannot delay an input or a timer. The server decides the game.
- **Treat content as a separate production effort.** A database full of valid JSON can still contain ambiguous facts, mistranslations or inadequate coverage for an evening of play. Begin editorial work alongside the engine.
- **Prioritize the final early.** The final determines how long the game lasts, how much inventory is needed and what players think their points are worth. It is the most important playtest after input feel.
- **Keep the design original.** Borrow the shared-screen quiz format, physicality of a buzzer and sense of occasion. Give Gabriel, the set, palette, melodies, dialogue, icons, transitions, question writing and character animation their own identity. Keep a provenance register.

### Guide

| Sections | Use them to review |
|---|---|
| 2–4 | Screen direction, a sample question, phone ergonomics and host flow |
| 5–7 | State transitions, each regular mode, disputed rules and Time Bank |
| 8–10 | Inventory, authoring, architecture, recovery, deployment and privacy |
| 11–14 | Implementation order, acceptance tests, model choice and decisions |

## 2. Creative direction | The rooftop arcade

**Proposed art direction.** A small live television studio on the roof of a city arcade. The city wakes up as players arrive. Each player’s hand-drawn face appears on a little cabinet with feet. During the show, the cabinets are contestant podiums. During the final, their illuminated power meters become time banks. The winner's drawing lights up the skyline. These recurring objects make the rules easier to understand.

**Gabriel** is an original pixel-art human presenter with a teal dinner jacket, broad expressive eyebrows, a gold microphone and a stack of cue cards. His silhouette and three or four strong poses should read from across the room. Keep him beside the board or in the wings during play. Use short, warm lines. Let the biggest laugh come from the players' drawings and the consequences of their choices.

| Scene | Main action | What stays clear |
|---|---|---|
| Attract / home | A rooftop sign switches on, windows blink awake, Gabriel catches his mic | Two obvious choices, Create room and Join room |
| Lobby | Each new cabinet rolls in, settles and displays its drawing. Ready turns its marquee on | Static high-contrast QR area with quiet margin, URL, code, names, team slots and exact start blocker |
| Opening | Stage doors rise, a camera move reveals the cast, Gabriel bows | Language-specific title, player count, skip control |
| Mode intro | Gabriel demonstrates the rule using two sample cabinets and one prop | One objective, one input instruction, one scoring consequence and actual OK count |
| Preview | The question board slides into its fixed reading position. Decorative motion settles | Prompt and media, unopened inputs, no distracting countdown |
| Live | The board is still. Timing rail shrinks. Stage lighting follows time pressure | All legally available choices and symbols, prompt, deadline and scores |
| Reveal | Winning tile lifts with a check mark. Others dim. Cabinets react once | Correct answer or mode outcome, explanation and score changes with reasons |
| Standings | Cabinets change position along short tracks, then hold | Full ranking, ties, team totals, names and individual points |
| Final | The city darkens. Points count into individual clock towers. Stopped clocks glow blue, running clocks drain | Each player's time and status, question board, wrong-answer deduction, elimination order |
| Podium | Top cabinets rise on lifts. The winner lights the roof sign. Confetti clears | Winner, two other placements if available, separate team podium, replay and history |

### TV composition

Design against a 1920 × 1080 reference frame, verify at 1280 × 720, and keep essential elements inside an initial 5% safe area. Reflow for narrower screens. Test the TV's own browser separately from a laptop connected by HDMI. Use three layers.

1. **Scenery** uses a low-resolution pixel grid, parallax skyline, studio lights and a handful of sprite sheets. Scale sprites on whole-pixel boundaries where possible. No moving texture behind text.
2. **Information** uses real HTML text and layout for prompts, choices, scores, subtitles, settings and host controls. Use the pixel font for titles and digits only where legible. Use a sturdy sans-serif with full Portuguese accents for reading.
3. **Effects** use bounded bursts for the buzzer, points, shields and victory. Effects never cover playable text, delay the next command or convey the only copy of a result.

Example live frame. Position, letter, shape and color agree with the phone. This is a layout sketch, not proposed artwork.

~~~text
┌───────────────────────────────────────────────────────────────────────────┐
│  FASTEST FINGER       ROUND 2 / 3       QUESTION 3 / 5         08.4 s    │
│  ▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱   │
│                                                                           │
│               Which planet is known as the Red Planet?                    │
│                                                                           │
│    ┌─────────────────────────────┐   ┌─────────────────────────────┐      │
│    │ A  ▲  RED       Venus       │   │ B  ◆  BLUE      Jupiter    │      │
│    └─────────────────────────────┘   └─────────────────────────────┘      │
│    ┌─────────────────────────────┐   ┌─────────────────────────────┐      │
│    │ C  ●  GREEN     Mars        │   │ D  ■  YELLOW    Mercury    │      │
│    └─────────────────────────────┘   └─────────────────────────────┘      │
│                                                                           │
│       [face] Ana       [face] Rui       [face] Mia       [face] Tom       │
│          2,000            1,770            1,450            1,000          │
└───────────────────────────────────────────────────────────────────────────┘
~~~

- Start with a prompt around 60–76 px and choices around 42–52 px at 1080p. Measure actual wrapping in both languages and from a sofa. Reject content that cannot fit a readable minimum. Never truncate a possible answer or scroll it during a timed question.
- For image questions, use a reserved media panel beside the prompt or equal-sized image tiles. Load and decode media on the display before opening the clock. A failed essential image pauses the event for retry or a documented void and replacement. No player loses time.
- For eight individuals use one strip. For 16 use four grouped team panels with team total and up to four compact member entries. In the individual final use two rows of eight clocks with unmistakable player identities. Never rotate a live clock out of view. Full standings can use two columns.
- Keep positions stable while accepting answers. Animate rank movements only at reveal or standings. During secret ballots, do not signal who chose which color. Hide even individual commitment cues where they would give away a role.

### Animation and audio production

| Asset family | First playable | Full pass |
|---|---|---|
| Gabriel | Idle, talk, point, cheer | Entrance, puzzled, tension, sympathy, reveal, farewell and localized dialogue variants |
| Cabinet | Face frame, ready light, bounce, dim | Shield pips, streak flame, wager drawer, clock meter, disconnect lamp, spectator pose |
| Stage | Skyline, board, lights, podium | Opening shutters, round signs, handoff trails, moving spotlight, safe particles |
| Sound | Join, ready, open, answer accepted, correct, wrong, victory | Original loops for lobby, questions, tension and results, ducking for speech, alternate short cues |

Use an initial six-to-twelve-frame-per-second sprite cadence with smooth position interpolation. Prefer CSS transforms and a single decorative Canvas 2D layer. Evaluate an additional renderer only if profiling shows a need. Preload the next *mode's generic assets* during standings. Keep future question media private. Cap particle count, disable expensive layers on slower devices, and offer a low-effects toggle. Aim for smooth 60 fps on the reference laptop and stable 30 fps on the selected TV. Measure before claiming either.

Unlock display audio on an explicit Create or Enable Sound action. Phones stay quiet. Provide master volume, mute, music/effects balance and an optional voice toggle. Ship captions for every Gabriel line. Localized text and animation carry the full show if the browser lacks a suitable voice or is offline. Stop or duck music on pause. Reduced motion replaces shakes, parallax and cross-stage movement with immediate state changes or brief fades. Avoid rapid flashes.

### A sample 12-second question

| Moment | Shared screen | Controller and server |
|---|---|---|
| Before open | Prompt settles, image is ready, Gabriel steps aside | Buttons visible but disabled. Server sets the authoritative opening time |
| 0 s | Options become readable, single opening chime, rail begins | Correct input mask becomes active. No early tap is queued |
| 3 s | Ana's cabinet lights up neutrally | Ana taps C. Phone shows pressed, then locked on acceptance. Correctness remains private |
| 9 s | Rail enters final segment, quiet ticks | Rui taps C. Same feedback. Misses remain possible until closure |
| Closure | Correct tile is marked, a short reason appears | Server closes once. Ana earns 800 and Rui 400 under speed scoring, assuming exact receipt times |
| Next 3–5 s | Score deltas land, explanation holds long enough to read | Disabled buttons. Next preview opens automatically. No host click |

Allow early closure only when the mode permits it and every relevant input is settled. Review actual reading times with Portuguese and English groups. Animation durations are presentation budgets. They never define the scoring clock.

## 3. Host and lobby experience

### Two routes to the sofa

- **Laptop or laptop + TV** · Run the packaged service on the laptop or another computer. Open the display in the laptop browser, optionally connect via HDMI, enter fullscreen and use the same local network for phones. Prioritize this setup for the first live playtest.
- **TV browser** · Open a short display URL on the TV. The service still runs on a computer on the network or on a hosted server. The television only needs a compatible browser. Support directional focus, select and back with a remote, a visible focused state and no hover-only functions. Do not promise support for every TV operating system. Pick actual test models and record results.
- **Hosted room** · The same client experience works through one HTTPS origin without requiring guests to join the same network. Surface connection quality and warn that close buzzer races depend on server receipt time.

### Setting up a show

1. **Create** produces an authenticated display session and room code. The display is allowed to manage the game. A host who wants to compete joins separately as a normal player on a phone.
2. **Choose language and format.** English or European Portuguese, individual or team. Offer Quick Play and Customize. Proposed Quick Play uses Point Builder, Fastest Finger and Time Bank, five questions in each regular round, mixed categories and a 12-second normal window. Show the complete setup before start.
3. **Build the running order.** Use reorderable round cards with Move up / down controls for remotes. Each offers compatible modes, category and difficulty filters, counts and timers only when applicable. Pin the mandatory final at the bottom. Explain variable-length modes in place.
4. **Randomize safely.** Allow locks on fields or rounds, randomize only unlocked settings, validate the entire resulting schedule, and provide undo. If nothing fits, retain the previous configuration and explain which constraint prevents a match.
5. **Preview inventory.** Show required counts, eligible distinct stock, special reserves, room history exclusions and warnings. Separate hard shortages from estimated variable-round risk. Offer specific fixes such as lowering a count or explicitly broadening a category.
6. **Keep the lobby live.** Joining works while settings are edited. A material change resets readiness and explains why. Volume or motion changes do not. Prevent destructive capacity reductions until the host resolves conflicting assignments. No silent ejection or team reshuffle.
7. **Start atomically.** Recheck host, lobby version, connected participants, names, team limits, readiness and inventory in the start operation. Freeze settings, tuning, roster and scoring version. Reject a stale double-start. Show an actionable reason whenever Start is disabled.

### Joining

The code uses six easy-to-distinguish characters, checked for collision. The QR carries only the reachable join URL and code. Always display a typed URL and manual code too. If the configured address is loopback, explain how to choose a reachable address before displaying a useless QR. Include a phone connection check in setup.

Phone flow → scan or enter code → choose a name → draw or choose a face → choose a team where relevant → Ready. Normalize names for comparison, preserve safe display spelling and enforce a tested length limit. A returning player can reclaim a place using the recovery policy. Do not create a second contestant.

- Canvas supports touch and pointer, a palette, three proposed brush sizes, undo, redo, eraser, clear with undo and a preview inside the cabinet. A default face skips drawing entirely. Send a bounded raster on save, validate size and dimensions, decode and re-encode server-side, strip metadata and reject malformed images.
- Team mode shows capacity in real time. If two people choose the last seat, one receives it and the other sees refreshed choices. Changing teams clears affected readiness. Host removal revokes the lobby player's access.
- Show a concise count such as “6 of 8 ready · Team 3 needs a player.” After launch, the host has pause, resume, audio and confirmed End controls. The normal question loop is automatic.

## 4. Phone remote

Use a **fixed 2 × 2 layout** in portrait or landscape, with safe-area padding, a small connection/status line and generous gutters. Size to the visible viewport including browser bars. Never rearrange active buttons to fill an empty spot. Give each control its own keyboard and screen-reader label. No question, answer copy, rank, balance, explanation or scoreboard reaches the phone during play.

| Position | Button | True/false | Wager | Other uses |
|---|---|---|---|---|
| Upper left | Red A ▲ | False | 0% | Sole buzzer, proposed Safe |
| Upper right | Blue B ◆ | Disabled | 10% | Proposed Risk |
| Lower left | Green C ● | True | 25% | Ordinary choice |
| Lower right | Yellow D ■ | Disabled | 50% | Ordinary choice |

- **Inputs** · Multiple choice enables four. Single buzz enables red only. Gradual reveal enables each button only as its tile appears. Show wager and risk mappings on the TV before accepting a commitment. For OK, replace the grid with one large control. Show only a prompt assignment letter during The Impostor alongside the controls. Use a distinct badge such as “Prompt B” to distinguish it from the blue B button.
- **Feel** · Provide immediate local pressed feedback, then a confirmed lock and optional short vibration after acknowledgement. If disconnected, clearly distinguish pending from accepted. On reconnect, fetch the authoritative lock. Never silently replay an unaccepted answer into a subsequent phase.
- **Moving targets** · Render only eligible avatars supplied for that action. Give each a large hit area, spawn on a spaced grid, drift at different speeds, bounce inside safe bounds and separate on near-collision. Resolve the tapped identity at touch-down. Keep identity stable while the finger lands. Provide a static grid toggle at all times and enable it automatically for reduced motion or insufficient space. Test 15 candidates on a small phone. Use labels to disambiguate similar drawings.
- **Interruption** · On visibility change or wake, resynchronize before enabling controls. Offer wake lock where supported. The game must work without it. A disconnected player sees rejoining status, a replaced phone sees a clear terminal message, an eliminated player sees spectator status. Distinguish out-for-this-round from out-of-the-final.

## 5. Rules engine and show timing

### Lifecycle

~~~text
Configure ↔ Lobby → Start and freeze settings → Opening
  → Explain mode → Fresh OK from eligible players
  → Mode-specific steps → Resolve → Reveal and explain → Apply/display deltas
  → Repeat challenge or show complete round standings
  → Explain next mode / final → Fresh OK
  → Convert points → Time Bank questions until winner
  → Individual podium → Team podium if applicable → Results → Replay / Close

Any running timed phase ↔ Paused with saved remaining durations
Inventory failure → Paused with diagnosis → Revalidate and resume / End
~~~

A round can contain several challenges. A challenge can contain several questions or actions. For example, a bomb cycle contains multiple questions under one hidden deadline. Give each level a stable identity. Persist scoring and reveal data in one resolution operation before playing the score animation. The presentation step must never add points a second time.

**OK barriers.** Require a fresh acknowledgement at every mode introduction including the final. A reconnect keeps an acknowledgement only for the same barrier. After a proposed 20-second disconnected grace period, let the host continue without the missing acknowledgements. Connected eligible players still need to press OK. The grace period does not suspend active questions.

**Timing.** Store authoritative open and close times. An answer is valid in the half-open interval from open inclusive to close exclusive. The room processor timestamps incoming commands on receipt, orders equal-time inputs deterministically using an ingress sequence and processes all due deadlines before later inputs. A late timer callback cannot extend an answer window. Serialize pause, answers and expiry through that same path. Do not use client clocks for scoring. Keep the hot path free of animation work.

**Pause.** Save remaining durations for every active timer, including hidden bomb fuse, current option, target deadline, shared question, each running personal clock and barrier grace. Invalidate old scheduled callbacks. On resume create new anchors with the same remaining durations. Preserve submitted answers, reservations and stopped clocks. Refreshing a display never starts a second phase.

**Shared scoring.** Store integer points. Fixed correct answer = 1,000. Timed correct answer = round(200 + 800 × clamp(1 − elapsed / duration, 0, 1)). Every eligible correct response earns its mode's points unless explicitly excepted. Wrong and missing answers default to zero. Apply authorized deductions only up to the available balance. Record actual deltas, reason, player, source resolution and resulting balance. Team score equals member balances. For rankings compare points, correct count descending, then cumulative correct response time ascending. Display true ties. Maintain separate objective accuracy, opinion votes and role statistics.

**Mode boundary.** Each mode registers a descriptor, compatible question kinds and player counts, settings validator, inventory estimator, instruction keys, event reducer, timer rules, completion predicate, score effects, view filters and test fixtures. The common engine supplies time, seeded randomness, selection, eligibility, reservations, ledger, sequence, persistence and scheduling. A reducer consumes state and an event and returns proposed state and effects. It cannot trust a client-supplied result. UI components bind to presentation states and permitted actions. Avoid a central mode switch.

## 6. All 14 regular modes

Five challenges by default where applicable. The following tables define intended behavior and at least one test that can catch a plausible implementation error. Proposed rulings below resolve gaps in the brief and should remain visible in the rules document.

| # | Mode and stage cue | Play and settlement | Critical check |
|---|---|---|---|
| 1 | Point Builder · stacks of coins | Everyone answers once. Each correct answer earns 1,000 | Two correct players at different speeds earn the same amount |
| 2 | Fastest Finger · racing light strips | All correct players earn proportional speed points | A later correct player still scores. Exact half-time earns 600 |
| 3 | Snap · sliding picture reel | One red buzz per player for the entire shuffled sequence. Score from correct tile appearance using its visible window. Wrong buzz loses up to 250 | A buzz on an earlier tile cannot be retried. Boundary belongs to the new tile |
| 4 | Pass the Bomb · wind-up fuse | Random holder alone answers. Correct earns 500 and passes across teams where possible. Wrong consumes a new question for the same holder. A secret 15–35 s fuse spans passes. Holder at expiry loses up to 500. Five cycles | A pass at expiry loses to the deadline. The client never receives the fuse time |
| 5 | Ask a Friend · two linked spotlights | Rotate nominator, select another player, only that friend answers. Correct pays 500 each. A teammate is allowed | No self-selection or double payment. Handle a missing friend |
| 6 | Hitman · arcade shields | Start with three shields each. All correct earn speed points. First correct chooses a rival to lose one shield. At zero spectate until round end. Stop at one player/team or the configured cap | No teammate hit. Restore everyone next round. Resolve cap by lives, correct count and response time |
| 7 | Point Stealer · coin conveyor | Available from round 4. Sequential red buzz. First correct selects a rival and takes up to 200 of their available points. Later correct buzzes earn speed points. Wrong buzz earns zero | A 130-point target loses 130 and the winner gains 130 in one transaction |
| 8 | Look Before You Leap · opening shutters | Reveal question and options gradually. Only visible colors can be locked. Score from common opening time | A forged tap on an unrevealed color is rejected without consuming a legal attempt |
| 9 | High Stakes · chip drawer | Before the prompt, reserve 0%, 10%, 25% or 50%. Correct restores the reserve and adds an equal bonus plus base. Wrong or missing loses the reserve | With 1,000 and a 25% stake, a 1,000 base yields 2,250 for correct or 750 for wrong |
| 10 | Majority Rules · crowd meter | Each private vote predicts its own choice. All options tied for most votes pay their voters 500. Ignore abstentions | A 2–2 split pays all four. An empty ballot pays nobody. Reveal distribution instead of a factual answer |
| 11 | Double or Nothing · double marquee | Safe answers normally. Risk reserves up to the last question's earnings, capped at current balance. Correct restores reserve and doubles that portion plus normal points. Wrong or missing loses reserve | A zero reserve still permits base points. A reconnect cannot reserve twice |
| 12 | Countdown · falling prize sign | Correct responses earn the current discrete step, from 1,000 down to 200 | Score exactly at each step boundary and reject a tap at close |
| 13 | The Impostor · split stage | Two prompts share four options. Randomize minority letter and player. Each phone privately sees its letter. Answer, discuss, vote by avatar, then reveal. Correct identification pays 500. Undetected impostor earns 1,000 | No role leak before reveal. Include teammates in voting. Test a tied ballot and abstentions |
| 14 | Streak Hunter · growing light trail | Apply 1×, 1.25×, 1.5×, 1.75×, then 2× to successive standard correct scores. Reset on miss or error | Fifth and sixth correct answers both use 2×. Reset at round end |

### Proposed rulings where the brief leaves room

- **Attacks and nominations.** Allow eight seconds for a choice. On timeout, use a recorded server draw from the current valid set and announce it. Never hit self, teammate or eliminated opponent. If no rival remains, skip the attack. Prefer a connected friend or bomb recipient. If no usable recipient exists, resolve without an indefinite wait. Never award absent players points through automatic choices. A disconnected contestant remains a valid hostile target while still active, so disconnecting cannot dodge an attack.
- **Bomb pacing.** Use a short visible answer window capped by the secret fuse. Timeout consumes a question for the holder. Show a compact correct-answer strip and reason on each resolution while the fuse continues. Include a minimum cadence between new questions to bound consumption. Do not encode the hidden deadline in countdown graphics, network fields or an audio loop.
- **Hitman.** Proposed cap is 20 questions, adjustable before launch. At the cap use remaining shields, then round correct answers and correct response time, aggregated by surviving team in team play. Allow an exact tied round result. Award no extra survival points unless agreed. With 16 people in four full teams it takes at least 36 successful attacks to eliminate three full teams, so a cap of 20 guarantees a cap decision in that setup. Show this consequence before start and offer a longer setting.
- **Point Stealer.** The first correct player receives only the transfer. Give each player one attempt, keep the correct tile window open for other speed scorers and select the target after closure. Prevent transfers below zero.
- **Risk modes.** Proposed base is a fixed 1,000. Round percentage reservations down to whole points. No wager selection means 0% or Safe. For Double or Nothing use the previous settled positive net gain in this round and start at zero. Keep reservations private until settlement. Restore unsettled reservations if an event is voided.
- **Countdown and streaks.** Start with five equal bands worth 1,000 / 800 / 600 / 400 / 200. For streaks multiply the standard rounded speed score and round the product once to the nearest point. Show the multiplier before the next answer.
- **The Impostor.** Recommend at least three participants, preferably four. A two-person game has no meaningful minority. Show the two prompts, then anonymous answer distribution, a short timed discussion and a private vote excluding self. Allow everyone to vote. Treat a unique plurality for the impostor as detected. A top tie means undetected. Correct voters still earn 500 individually. A missed vote is an abstention. Require impostor participation to earn the evasion bonus. Confirm this interpretation before mode implementation.
- **Reveals.** Explain objective questions after each resolution. For opinions explain the distribution. For the paired prompts explain the assignment and votes. Neither subjective challenge invents a factual correct answer.

## 7. Time Bank | Design the ending before expanding the middle

Freeze regular totals and team standings. Convert points to milliseconds at **10 ms per point**, so 50 points buys 0.5 seconds and 1,000 buys 10 seconds. No free time and no new points. Present this conversion as the transformation of each cabinet's power meter. Keep the saved score intact.

1. Eliminate zero balances at entry. Resolve a sole survivor immediately. For all zero or coincident last eliminations use pre-final points, accuracy, cumulative response time and a reproducible seeded draw in that order. Record the tie decision.
2. Open one new multiple-choice question to all survivors. Store the start anchor, shared deadline and each running player's time at open. Schedule the earliest actionable expiry. Render clocks locally from anchors, without sending a network event every frame.
3. Before any action, process earlier or equal expiries. Correct locks and stops that player's clock. Wrong locks, subtracts 3 seconds immediately and keeps the clock running while waiting for others. A wrong answer that consumes the remaining bank eliminates immediately. Unanswered players simply spend elapsed time.
4. Close at the earliest of all survivors locked, shared deadline or winner determined. Stop every clock during preview, explanation, transitions and pauses. A wrong answer that completes the set incurs its penalty, then the window closes immediately.
5. On simultaneous expiry evaluate the whole group before picking a winner. Never use array iteration order. Store elimination time, reason, tie fields and resulting placement. Last survivor wins at once. Show the deciding answer or outcome before the podium. Rank the rest by reverse elimination order.
6. If inventory runs out with multiple survivors, freeze remaining time and explain the shortage. Let the host retry after importing content or explicitly broaden valid filters. Ending early records an incomplete game. Never reuse a question or invent a winner.

### Worked clock test

Ana starts with 1,200 points (12 s), Rui with 900 (9 s) and Mia with 600 (6 s). At 2 s Ana answers correctly and stops at 10 s. At 3 s Rui answers incorrectly and has 3 s left after the penalty. Mia does not answer. At 6 s both Rui and Mia expire together. Ana wins immediately with 10 s left. Rui places second on pre-final points. A pause of any duration inserted at 4 s must yield exactly the same result.

### Why the playtest matters

Two players with 10,000 points each have 100 s each. If both answer correctly after two seconds every time, the match can consume roughly 50 questions before exhaustion of their clocks. At four seconds of additional preview and reveal per question, that illustrative final alone approaches five minutes. Faster correct answers can consume even more questions. Long regular games or wager multipliers can increase starting balances sharply.

Keep the requested default. Track starting bank distribution, final duration, questions consumed and how long eliminated people sit out. Compare the default to a separately selectable faster conversion only after observing play. Do not silently clamp earned time, force a question cap or spend time during explanation. Test whether a large lead makes the last few questions feel predetermined.

## 8. Content and question supply

### Initial production target

Propose **360 original bilingual records** to give the minimum of 300 some breathing room. A translation pair counts as one record. Extra records improve choice but cannot guarantee arbitrarily long sessions.

| Pool | Suggested allocation | Purpose |
|---|---|---|
| Standard | 10 categories × 30 = 300 | Per category aim for 24 multiple choice and 6 true/false, split across easy, medium and hard |
| Opinion | 30 | Family-friendly prompts with four plausible, distinct choices and no correct ID |
| Paired | 30 | Two natural prompts with the same four usable choices, reviewed for unintended giveaways |
| Image-backed subset | At least 30 within those totals | Mix prompt and option images with original or licensed art, provenance and bilingual alt text |

Use the brief's categories of general knowledge, history, geography, science and technology, sports, cinema and television, music, videogames, food and culture. An even split of 24 multiple-choice questions across three difficulties leaves just **eight** for a single category and difficulty. Two five-question rounds with precisely that filter already exceed supply. Surface this in setup and grow the bank based on shortages observed during play.

### Authoring pipeline

1. Keep canonical records in `data/questions/questions.json`, schema in `data/questions/question.schema.json`, local media in `data/questions/assets/` and examples for every kind in `docs/QUESTION_AUTHORING.md`. Track stable IDs, revision, review status, sources, date checked, license and author where applicable.
2. Draft in small batches from a coverage grid. Check the fact and distractors against reputable sources, record actual references, and review both versions for equivalent meaning, natural pt-PT phrasing and accidental clues. Prefer durable facts. Date time-sensitive claims or remove them. Opinion and paired records receive editorial review for fairness and compatibility.
3. Validate types, option uniqueness, stable IDs, correct ID membership, fixed true/false mapping, paired compatibility, language completeness, meaningful explanations, content fingerprints, asset path confinement, MIME, byte and dimension limits. Support bounded validated Base64 where needed. Flag near duplicates and semantic ambiguity for a second reading. Schema validation alone cannot verify a fact.
4. Render every record in a display-fit test at target resolutions with the actual fonts. Catch long Portuguese words, accents, awkward wrapping, mismatched image ratios and alt text that discloses an answer.
5. Run `scripts/validate-questions.ts` before an idempotent import. Upsert by ID, preserve revision history and retain the actual version presented in past games. Do not reset games, used IDs or scores. Keep unreviewed content outside playable pools. Confirm import twice yields identical counts.
6. Document how a human or AI assistant can append a batch, supply evidence, validate and preview it without rewriting unrelated content. No runtime AI, external trivia provider or admin dashboard is needed.

### Selection and exhaustion

- Build the eligible ID set for each slot from reviewed, compatible, localized records minus everything already shown in this room, including prior games. Preserve identity across translations. Shuffle option placement on the server once per presentation, store the mapping and reuse it after refresh. True and false stay fixed.
- **Check overlapping filters together.** If one round can use any science question and another needs five hard science questions, protect the narrow pool. Model fixed slots and eligible IDs as a matching problem. A complete assignment proves the fixed schedule fits. Return the conflicting groups when it fails. Validate again under the start lock.
- Reserve fixed future slots before drawing extras. Estimate variable demand separately using Hitman's cap, bomb cycles and cadence, and plausible Time Bank consumption. Expose reserve assumptions. Show green for fixed coverage, amber for elevated exhaustion risk and a blocked start for a known shortage. Give the final a visible reserve of eligible multiple-choice questions.
- Record consumption with a unique room and question constraint in the same transaction that commits the presentation. Scheduling alone does not consume stock. Never mark a reconnect as a new presentation. Replay keeps the room's used set. Creating a genuinely new room starts a fresh set.
- Track actual use and remaining safe capacity after each draw. In case of unexpected shortage pause at a safe boundary, preserve all timers, identify the shortage and offer only explicit recovery actions. Test exhaustion inside a bomb cycle and during the final.

## 9. Architecture and data boundaries

~~~text
TV / laptop display             Mobile controllers
         └─────── same origin HTTP + Socket.IO ───────┘
                          │
                Express + session checks
                          │
            Serialized command stream per room
                          │
              Game engine + mode registry
                │                     │
      PostgreSQL via Prisma         Redis
      snapshots, history,           live room cache, reconnect,
      ledger, question bank         ownership and coordination
                          │
               Filtered role-specific views
~~~

### Proposed repository

| Location | Responsibility |
|---|---|
| `apps/web` | Vite, React, Tailwind, display and controller routes, host history, accessibility, media and show renderer |
| `apps/server` | Node.js, Express, Socket.IO, command routing, identity, persistence, deadlines, health and cleanup |
| `packages/engine` | Pure TypeScript rules, simulated clock, deterministic random choices, scoring, modes, final and inventory allocation |
| `packages/contracts` | Versioned runtime schemas, command types, role-specific view types, error codes, shared configuration |
| `packages/i18n` | English and pt-PT messages, Gabriel scripts, number formatting and completeness checks |
| `data/questions`, `scripts`, `prisma` | Content, media, validation, imports, models and migrations |
| `tests`, `docs`, `infra` | Browser and simulated players, integration fixtures, operator guides, Compose and reverse proxy |

Keep answer keys, import data and private engine state out of the web bundle. Use one client build with separate lazy-loaded routes. A phone should not need to download the whole studio, music or question assets.

### Command and delivery contract

Each authenticated command carries a unique command ID, applicable game and phase IDs, and a validated payload. The server derives player identity from the session and stamps receipt time. Use a room sequence to order updates and a separate phase or action generation for input validity. Do not reject another player's legal answer merely because the first player's answer advanced the room sequence.

| Recipient | Receives | Must never receive prematurely |
|---|---|---|
| Display | Public board, prompt, presented options, clock anchors, public scores, team status, allowed host actions | Answer key, future prompts, bomb fuse, private votes, minority assignment or uncommitted wager data |
| Active phone | Its avatar, legal actions, button mask, acceptance state, eligible targets when necessary, own prompt letter where applicable | Prompt, option texts, explanations, score, rank, other assignments or secret deadlines |
| Spectator / replaced phone | Spectator status or replacement notice | Live input authority or another participant's state |
| Authorized history | Completed games belonging to the host credential, results, stats and permitted details | Other rooms or active answer keys |

- Commands cover create, join, restore, replace, avatar, team, ready, configure, start, OK, buzz, answer, wager, target, vote, pause, resume, end, sync and replay. Acknowledge accepted commands or return a precise reason such as already locked, phase closed, session replaced or not eligible.
- Construct views from explicit allowlists and test serialized network payloads. Hiding fields with CSS does not preserve secrecy. Avoid answer-revealing filenames and accessible text. Send a full filtered snapshot on reconnect or sequence gaps. An old packet must never rewind a newer view.
- Use one writer per room. For each accepted change, validate identity and generation, deduplicate the command, compute effects, commit the state and related records, then publish. Recover a lost acknowledgement by command ID. Enforce one answer per eligible player and action window with persistent uniqueness as well as in-memory validation.

### Persistence and recovery

**PostgreSQL** owns durable game state. Model host credentials, rooms, participants, controller generations, teams and memberships, games and frozen settings, round and challenge instances, question revisions and translations, media, presentations, room usage, answers, reservations, ledger, eliminations, final standings and checkpoints. Include timestamps, reasons, idempotency keys and indexes for room history, accepted commands and used questions. Keep balances auditable from the ledger.

**Redis** keeps hot room snapshots, reconnect lookups, rate-limit counters, expiring ownership and coordination. Use versioned writes so an obsolete owner cannot overwrite a newer checkpoint. Persist deadlines and random outcomes. Cache loss must not lose a committed score. Start with one authoritative Node process serving multiple rooms. Test two actual replicas with a compatible adapter, ownership handover and database version checks before claiming scale-out support.

**Failure policy.** When durable writes fail, stop accepting unverifiable outcomes and signal interruption. Rebuild from the last committed checkpoint, invalidate obsolete timers, restore accepted locks, then resume under host control after a service outage. Define how elapsed outage time is excluded using a persisted heartbeat. A normal phone disconnect never pauses play. Proposed display-loss behavior is a short reconnect grace followed by an automatic pause if the only display is absent. Test and document this separately from player disconnection.

**History.** Show completed date, settings, podium, regular ranking, team ranking, accuracy, average correct response time and score changes. Mark incomplete games clearly. Access follows the original host credential. Warn that clearing browser storage can remove access. Proposed defaults to review are two hours for idle lobbies, 24 hours for abandoned or replayable rooms and 90 days for private game history. Do not expire a room in active use. Remove expired tokens, unused avatar files and associated personal data on schedule.

## 10. Sessions, operation and deployment

### Reconnecting and changing phones

1. Issue independent, high-entropy host and player credentials. Store a durable player token locally, scoped to the room, and prefer protected same-origin cookies where applicable. Keep host rights out of QR links, room codes, player tokens, logs and replay links. Authorize every host command on the server.
2. On refresh restore the same participant, team, avatar, score, submitted action, lives, final bank, spectator state and legal controls. Refreshing the display restores the same show and host privileges without resetting timers.
3. Without a token, offer existing-name recovery for an active game. Normalize the submitted name and rate-limit attempts. In the brief's convenience mode, a successful match rotates the credential and session generation atomically. Notify and invalidate the old controller, including delayed packets already in flight.
4. Explain the tradeoff plainly. Anyone who knows a room code and player name could take that controller in convenience mode. Keep the requested default, make host approval or recovery PIN configurable and recommend the stricter policy for hosted play. No player recovery path can become a host.
5. Reject new participants after launch. A disconnected player remains visible in the roster. A return after elimination restores a spectator. A missing input produces its normal timeout result. During a scheduled break, use the separate OK grace policy.

### Operations checklist

- Pin tested dependency versions and commit a lockfile. Provide a sample environment file without secrets. Set the reachable public URL, allowed origin, persistence connections, credential settings, limits, retention and recovery policy through validated configuration.
- Compose services include the application, PostgreSQL and Redis. Document migration and seed ordering, persistent volumes, backups, readiness checks and clean rebuild. Serve all fonts, sprites, sound and trivia locally. Confirm LAN play with external internet disconnected after installation.
- In hosted operation terminate HTTPS at the reverse proxy and forward WebSocket upgrades and appropriate timeouts through the same public origin. Keep data services private. Verify the phone QR from a different network. Document Wi-Fi client isolation, incorrect LAN address, blocked port, audio unlock and TV browser troubleshooting.
- Enforce payload schemas, bounded names and media, per-session and per-room rate limits, origin checks, room membership and authorization. Avoid raw tokens, player drawings and secret answers in operational logs. Show safe error messages to participants.
- Collect room counts, event processing delay, command acknowledgement latency, rejected stale inputs, reconnects, phase duration, consumed questions, inventory pauses and incomplete matches. Use anonymized identifiers. Distinguish network delay from server processing and rendering cost.
- Include health and readiness endpoints, structured logs with correlation IDs and cleanup jobs. Test graceful restart, process interruption, Redis loss and database unavailability before treating active-room recovery as complete.

## 11. Delivery milestones and release gates

Build in reviewable increments. Each milestone includes a short demonstration, updated progress checklist, type checking, linting, relevant rule and browser tests and migration checks where the schema changes. Keep a list of defects and untested environments. Avoid postponing visual feedback, localization or failure handling to the last week.

| Stage | Work in order | Exit evidence |
|---|---|---|
| 0 · Lock the design | Record rule assumptions and tuning. Sketch lobby, live question, 16-player final, phone and podium. Choose a first TV, laptop and phone matrix. Define one scripted reference match | Reviewed screens in English and pt-PT, transition diagram, test cases and agreed performance targets |
| 1 · Foundation and content | Create workspace, pinned stack, Compose, migrations, command contracts, build checks, localization, schema and seed importer. Start a small reviewed pack and the 360-record coverage tracker | Clean checkout starts, migrations run, seed twice without duplicates, invalid fixtures fail and one display can reach the server |
| 2 · Lobby and connection | Create room, QR/manual join, authenticated sessions, drawing, readiness, roster, settings, teams, inventory checks, reconnect and host removal | Two real phones join from the QR. Simulated 8-player and 16-player rosters enforce capacities. Refresh does not duplicate anyone |
| 3 · First two rounds | Implement deterministic engine, OK barrier, four-color controller, fixed and timed scoring, ledger, standings, pause, basic audio and Gabriel reactions | One live round of each type, automatic progression, verified times and no early answer disclosure |
| 4 · First complete party | Implement Time Bank, simultaneous eliminations, individual and team results, podium, replay, history and one polished stage | Two to four people finish a match on the intended TV. Capture actual timings, reader feedback, controller mistakes and replay inventory |
| 5 · More timed modes | Countdown, Streak Hunter, Snap and Look Before You Leap. Add discrete clocks, sequential tiles and partial masks | Tests at all option and tick boundaries. No hidden color is actionable. First accepted attempt remains binding |
| 6 · Social and targeting modes | Moving/static picker, Ask a Friend, Point Stealer, Hitman and Pass the Bomb. Add nested timers and team restrictions | Full team session, no illegal targets, no negative scores, bomb expiry survives pause and reconnect, Hitman cap works |
| 7 · Bets and secrets | Reservation accounting, High Stakes, Double or Nothing, Majority Rules and The Impostor | Exact settlement under reconnect, no private-view leaks, tie and abstention cases pass, both languages playable |
| 8 · Complete the show | Finish art, original music and effects, all Gabriel lines, large rosters, history statistics, bilingual content review, image and font checks | All 14 modes plus final playable. Review every screen with reduced motion and muted sound. Verify inventory and provenance counts |
| 9 · Reliability and release | Run concurrent rooms, race and restart tests, LAN and hosted deployment checks, TV remote testing, mobile interruptions, performance tuning and documentation | Reproducible clean Compose run, completed matrix and known limitations report. Claim only verified platforms and deployment modes |

### The most useful checkpoint

After stage 4, run the game without coaching the group. Observe whether guests can join, learn the colors, understand why a score changed and explain why the winner won. Ask each person which moment made them look away from the TV. Record where a player hesitated and whether the cause was copy, animation, timing, input or a rule. Fix those issues before multiplying them across twelve more modes.

**Parallel work once implementation is authorized.** The content pipeline can proceed from stage 1. Character animation and sound can be prototyped against recorded public state from stage 3. Device testing starts in the lobby. Finish the timed and privacy contracts before splitting mode implementation into independent tasks. Estimate the remaining project after the first real playtest and a measured content-review batch. Generated code volume is a poor proxy for editorial effort and device compatibility.

## 12. Verification plan

### Automated layers

| Layer | Tests and invariants |
|---|---|
| Pure rules | Fake clock and recorded seeds. Every mode has ordinary play, all wrong, timeout, exact boundary, pause/resume, reconnect and completion tests. Validate score floor, team sums, transfer conservation, reservation settlement and final monotonic time |
| Simulated matches | Run many seeded schedules. Assert no duplicate consumption, illegal target, second resolution or negative balance. Every running step has a future event, valid player action or explicit recovery state. Print a reproducible trace for failures |
| Database and sockets | Real PostgreSQL and Redis. Test simultaneous joins, last team seat, readiness reset, stale configuration, double start, repeated commands, device replacement, lost acknowledgement, concurrent deadlines, restart and history isolation |
| Payload inspection | Capture actual display, player, spectator and replaced-session messages across every phase. Assert absence of answer keys, future content, forbidden phone fields, hidden fuse and other players' secrets |
| Playwright | Separate browser contexts for display and each participant. Exercise QR destination and manual code, drawing, team changes, all modes, localized screens, mobile rotation, standings, podium and replay. Capture screenshots and traces on failure |
| Content | Validate full bank, revision imports, duplicate fingerprints, broken assets, label overflow, unsupported mode selections, overlapping filters, exhaustion, opt-in expansion and same-room replay |
| Deployment | Clean Compose startup, migrations and import, readiness, reverse proxy and WebSocket upgrade, offline LAN and restart. Test cross-instance handover if enabling replicas |

### Essential scenarios to script

1. **Eight individuals.** Join eight, refuse a ninth, remove one, fill the seat, edit settings, confirm readiness resets, start only once and refuse a new identity mid-game.
2. **Sixteen people.** Four full teams. Attempt an overfill, a teammate attack and an allowed cooperative nomination. Verify grouped points equal contributions. Preserve the frozen team podium even when an individual from a lower-ranked team wins.
3. **Two rooms at once.** Use the same names and some of the same question IDs across rooms. Pause one, finish the other, replay and attempt to access another host's history. Observe no cross-room changes.
4. **Dropped phone.** Disconnect before an answer, after acceptance but before acknowledgement, while holding the bomb and after elimination. Restore each role. Replace the controller and verify old commands fail.
5. **Timing.** Tap twice, submit stale phase IDs, answer immediately before and at the deadline, pause during an option change, race a pass against expiry and resume with the original remaining duration.
6. **Final.** All players start at zero, a single nonzero survivor, sub-second balances, wrong answer ending the window, exact ties, simultaneous expiries, paused clocks and a depleted question bank.
7. **Slow or unavailable services.** Delay a media response, disable vibration and voice, simulate poor network conditions, suspend a phone, refresh the display and interrupt the room owner. A clear state must replace any endless spinner.
8. **Replay.** Play twice in the same room and compare presented IDs, then create a new room and verify the pool is independent. Check the first game's history remains unchanged after a question revision.

### Real-device and usability checks

- Use an iPhone with Safari, an Android phone with Chrome, laptop browsers, a laptop connected by HDMI and at least one named smart-TV browser. Include phone widths around 320–430 CSS pixels, portrait and landscape, safe areas and 720p / 1080p shared screens. Simulated devices complement physical touch, audio and TV remote tests.
- Measure local press feedback, network acknowledgement, server processing and frame pacing separately. Proposed first targets are pressed feedback within 50 ms and a 95th-percentile acknowledgement within 150 ms on a healthy local network. Record device and network conditions. Test with added latency and report limitations of speed-based rules.
- Read every screen from the sofa with the longest supported names and Portuguese text. Check in grayscale, with muted sound, with reduced motion, using keyboard or directional remote, and with screen-reader labels on the controller. Check that the QR scans from ordinary viewing distance.
- Record join time, accidental taps, missed OK prompts, regular round and final duration, question usage, disconnections and willingness to replay. Repeat with a group unfamiliar with the game. A fast technical demo is insufficient evidence of party pacing.

### Release artifacts

Deliver source, original assets and licenses, pinned dependencies, lockfile, environment example, Compose configuration, database migrations, bilingual bank, validator, seed importer, automated suites and a synthetic-player harness. Include `README.md`, `docs/QUESTION_AUTHORING.md`, `docs/GAME_MODES.md` and `docs/ARCHITECTURE.md`. Add a short playtest report and checklist mapping every brief requirement to a test or a recorded manual observation. Clearly separate passed, failed, blocked and untested cases.

## 13. How to use stronger and lighter models

**Recommendation** · Use the strongest reasoning model for planning **and the first working match**. Then delegate bounded tasks to a faster, lower-cost coding model behind the established interfaces and tests. Bring the strongest model back for critical changes and milestone review. If using just one model initially, choose the strongest one through the first physical playtest.

| Work | Recommended approach | Why |
|---|---|---|
| Architecture, protocol, authority, recovery, inventory and Time Bank | Strongest model for design, implementation and review | Small mistakes can affect every room or silently change results |
| Initial TV art direction and controller behavior | Strongest model for the first screen and critique, then iterate with visual references and real-device feedback | A consistent identity and clear input language pay off across all modes |
| Repetitive components, translations scaffolding, fixtures and documentation | Lighter coding model with examples and precise acceptance tests | Easy to constrain, compare and verify |
| Straightforward variants after the engine stabilizes | Lighter model for Countdown or Streak Hunter, stronger review of boundary behavior | Reuses existing time and scoring functions |
| Wagers, moving targets, hidden roles, bomb timing, scaling | Strongest model for shared rules and integration, lighter model for isolated presentation work | Concurrency, privacy and settlement errors often span modules |
| Question drafts and localization | Batch drafting with a lighter model, evidence checks and independent bilingual editorial review | Fluency does not establish factual accuracy or fair wording |

**Example bounded coding assignment for later** · Implement Countdown using the existing timed-mode interface and score ledger. Use the five agreed prize bands. Add tests immediately before, at and after each band boundary, at deadline, after pause and after reconnection. Make no changes to session recovery or other modes. Report changed files, commands actually run and outstanding risks.

Give each task the relevant brief section, the current architecture and one reference implementation. Require a small diff and reproducible evidence. Review both the code and the actual rendered result. A cheaper model that repeatedly needs cross-module repair may cost more overall.

## 14. Decisions to carry into implementation

These are proposed defaults, open to revision. They do not change the original brief.

| Decision | Starting proposal | When to revisit |
|---|---|---|
| Visual identity | Rooftop pixel-art studio, expressive Gabriel, walking player cabinets | First still frames and motion sample |
| First setup | Laptop on LAN, TV via browser or HDMI, two physical phones, Quick Play | Before the first live demonstration |
| Languages | Include English and European Portuguese from the first vertical slice | Validate on every content batch |
| Timing | 12-second ordinary question, 8-second target selection, 20-second disconnected OK grace | First playtest and network tests |
| Final | Keep 100 points per second, no free time, 3-second wrong penalty | Measure duration, inventory and spectator downtime after stage 4 |
| Content | Aim for 360 reviewed bilingual records with 300 standard questions | Review coverage after the first 30-record batch |
| Recovery | Convenience mode by default as specified, recommend host approval for public rooms | Before any hosted release |
| Rules requiring sign-off | Impostor detection and minimum group size, Hitman cap, wager base, disconnected targeting and screen-loss behavior | Before their respective implementation milestones |

**First implementation request when ready** · Authorize stages 0–4 as the first delivery. Require a real playable match, original presentation, test evidence, a list of untested devices and a progress checklist against full V1. Review the feel of that match before committing to the remaining mode production. The source brief remains the complete release scope.

