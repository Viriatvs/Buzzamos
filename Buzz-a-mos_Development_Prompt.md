# Buzz’a-mos — Full-stack game development prompt

## 1. Role and objective

Act as a senior full-stack game engineer, real-time multiplayer architect, UX designer and QA engineer. Build **Buzz’a-mos**, an original browser-based multiplayer party trivia game for friends and families. It should have the energetic atmosphere of a television quiz show, with original retro arcade graphics, animations, music, sound effects and a virtual presenter named **Gabriel**.

Do not reproduce existing games' proprietary artwork, characters, interfaces, music, question banks or audiovisual assets. Create an original visual identity and assets for this project.

The shared screen (smart TV browser, laptop, desktop or projector) displays the entire game. Each participant uses their smartphone browser as a wireless controller. No app installation or registration is required. Support multiple simultaneous isolated rooms.

Build a functioning end-to-end application, not just a mockup. Do not silently drop game modes or replace working functionality with placeholders. If an implementation decision is unspecified, document the assumption, expose relevant gameplay parameters in centralized configuration, and prefer maintainable defaults.

## 2. Technical stack

- TypeScript throughout.
- Frontend: React, Vite, Tailwind CSS.
- Backend: Node.js, Express, Socket.IO.
- Persistence: PostgreSQL and Prisma.
- Active room state, reconnect information and distributed coordination: Redis.
- Docker Compose for development and production-like local deployment.
- Provide automated unit, integration and multiplayer browser tests (Playwright).
- Use a monorepo or clearly separated packages for frontend, backend, shared contracts and question content.
- Serve HTTP and Socket.IO through one public origin in production; support health checks, HTTPS behind a reverse proxy, WebSocket upgrades and configurable public URL. Support LAN access without external cloud dependencies, as well as internet-hosted deployments.
- Choose stable dependencies, pin versions, commit the lockfile, supply an example environment file, and do not hardcode secrets.

## 3. Room creation and game configuration

The home screen provides Create room and Join room actions. Display mode is intended for TV/desktop browsers; player mode is mobile-first.

The host creates a room on the shared display. The host can also participate by joining on a separate phone, just like everyone else. Host controls and player controls are separate sessions.

Provide the following settings:
- Language: European Portuguese (pt-PT) or English (en).
- Free-for-all: 2–8 individuals.
- Team competition: 2–4 teams, maximum 4 players per team, maximum 16 participants. Require all configured teams to have at least one player before starting.
- Number of regular rounds; each normal round has 5 mini-rounds/questions or equivalent challenges by default.
- Selection and ordering of enabled game modes; per-round difficulty and category, or mixed categories/difficulties using explicitly configured filters.
- Per-round question time limit and question count where the game mode supports them.
- Randomize full configuration or selected fields within valid settings.
- Preview the available question inventory for the selected language/difficulty/category, before starting. Prevent a configuration that cannot be fulfilled with enough distinct eligible questions.
- Mandatory elimination-style final round; cannot be disabled in the initial version.
- Display audio settings, with volume and mute controls.

Allow configuration edits while waiting in the lobby; lock settings when the game starts. Changes affecting players reset readiness. Provide large, remote-friendly UI controls and clear room capacity validation.

## 4. Joining and lobby lifecycle

Generate a unique short human-readable room code (e.g. 6 uppercase alphanumeric characters, omitting ambiguous characters) and a QR code pointing to the join URL. Manual room code entry must also work. Never embed localhost in QR codes intended for phones: use the configured public or LAN-accessible URL.

Join flow:
1. Scan QR code or enter room code.
2. Enter a unique display name (case-insensitive normalized comparison within a room).
3. Draw a personalized avatar with a touch-friendly drawing canvas: color palette, brush sizes, eraser, clear, undo and redo. Save the drawing as a bounded-size PNG or WebP. Offer a default avatar if the player elects not to draw.
4. Choose an available team in team mode, or optionally join first and select a team in the lobby. Allow changing teams before starting, subject to team capacity.
5. Press Ready.

The shared display shows code, QR, each person's name, drawing, team and readiness status in real time. Allow the host to remove unwanted participants in the lobby. The Start button stays disabled until the minimum player count, valid configuration, team membership and all participants' ready states are satisfied. Highlight Start when eligible; if anyone becomes unready, disable it again. Only the host session can start.

After the game starts, do not allow new participants to join, but support existing-player reconnection.

### Reconnection and session replacement

Persist a cryptographically random player session token locally in the player's browser. On reconnect with the token, restore the same player identity, avatar, score, team, lives and current game phase. If a browser no longer has the token, a player who enters an already-running room is prompted for their existing name. If the name matches an existing participant, the new device can replace the prior controller session and inherit that participant's state; invalidate the previous socket/session and notify it of replacement. Never create an additional player during an active game.

Name-only recovery is intentionally requested for party convenience but permits anyone who knows the code and name to take over a controller. Make this policy configurable: provide a hardened alternative using an optional recovery PIN or explicit host approval. Default to the requested convenience mode, clearly document the tradeoff, rate-limit attempts, and prevent any player takeover from granting host privileges.

Maintain disconnected participants during play and display their status. Timers continue according to game rules; disconnected players cannot score through inactivity. The host can pause/resume or end the room through authenticated host controls. Reconnection after elimination restores spectator status, not active eligibility. Preserve game state if the display browser refreshes and ensure no duplicate phase transitions.

## 5. Main display and smartphone interface

### Main screen

Design a distinct, original retro arcade show, optimized for 16:9 televisions and large viewing distances, with responsive desktop and mobile layouts.

- Original animated virtual presenter **Gabriel** introduces the game, explains rounds and announces results. Use original artwork/animation and localized text, optionally browser speech synthesis if available; all spoken content must have visible text equivalents.
- Clearly visible question, image when applicable, four color-coded answer options and timing indicator.
- Persistent, legible player score strip during gameplay. In team games show individual contributions and team scores, without crowding the question area. Use a responsive/condensed leaderboard treatment for up to 16 participants.
- Avatars animate for answers, celebrations, round events, penalties and elimination.
- Music, answer sounds, countdown cues, correct/incorrect and victory animations; avoid excessive flashing. Handle browser autoplay by enabling sound after host interaction. Provide reduced-motion and mute options.
- After every question, show the correct answer and a short localized explanation.
- At the end of each regular round, show the full ranked table with rank, avatar, name and points; show team standings in team mode.
- At game end, show the top-three player podium and, in team mode, a separate top-three team podium (or fewer if fewer teams participated).

### Smartphone controller

Phones are not secondary scoreboards: do not show questions, answer texts, explanations, score or rank on them during play. Use four large rectangular response buttons in a stable order: red, blue, green and yellow. On-screen options carry the same colors and distinct symbols/letters for color accessibility. Use non-overlapping touch areas, feedback and locked/disabled states.

- Multiple choice: enable all four buttons.
- True/false: use two defined colors (green = true, red = false), disable the other two, and show the mapping on the shared screen.
- Single buzzer modes: enable only red.
- Ready/OK phases: show one prominent OK control.
- Opponent selection: replace the layout temporarily with eligible opponents' avatars moving randomly at varying speeds within the visible controller area. Targets must remain tappable, stay in bounds, and never overlap excessively. Provide a reduced-motion/static alternative.
- Vibrate briefly on accepted input where supported; otherwise use visual feedback. Keep control response immediate.
- The first submitted answer is definitive. Duplicate or stale controls are ignored server-side. On elimination, the phone displays spectator status without active answer controls.

## 6. Authoritative round engine

Each normal round is a sequence of five mini-rounds by default. Some special modes use different internal structures; never force them into an incompatible multiple-choice loop. The final is always variable-length, ending only when a winner remains.

Model explicit room/round phases, e.g. CONFIGURING → LOBBY → INTRODUCTION → AWAITING_READY → QUESTION_PREVIEW → ANSWERING → optional TARGET_SELECTION → REVEAL → SCORE_UPDATE → NEXT_QUESTION or ROUND_STANDINGS → FINAL → PODIUM → COMPLETE. Allow pause/resume as an explicit state that freezes gameplay timers.

After each round, Gabriel explains the next mode on the display. Each connected eligible player must acknowledge with OK before the next round starts. Readiness is scoped to the current phase and cannot be reused. For disconnected players, wait a configurable reconnect grace period, then allow the host to confirm continuing without blocking indefinitely. Once readiness is satisfied, play progresses automatically; no host click is needed between questions.

All scores, clocks, outcomes, randomness, target eligibility and phase transitions are server-authoritative. The host browser and phones render filtered views. Never send correct answer IDs, future questions, hidden bomb deadlines, wager resolution or other players’ secret-role data to unauthorized clients before the appropriate time.

Use server timestamps/deadlines, stable room/player/round/question/phase IDs, room-local sequence numbers and idempotent commands. Record answers on server receipt, validate active phase, player eligibility and button mapping. Handle close races deterministically and do not trust client timing or score values. Explain in documentation that internet latency can affect close races; LAN play minimizes this issue. Broadcast remaining-time anchors and synchronize clients to server time for animation. Use atomic or serialized room processing so timer expiry and incoming answers cannot resolve a question twice.

### Standard scoring

- Correct fixed-point answers: default 1,000 points for Point Builder.
- Speed scoring: default 1,000 maximum, 200 minimum for each correct answer inside the time window. Use proportional response time, not position: points = round(200 + 800 × clamp(1 − elapsedMs / durationMs, 0, 1)). Every correct answer earns points, with the quickest gaining the most (rounded ties may occur).
- Incorrect answers, timeouts and missed attempts award zero by default.
- Penalties apply only in specifically defined modes; normalize individual scores at zero after any deduction. No negative total scores.
- Persist point changes as ledger events for replay, investigation and statistics. Team score is the sum of member scores; individual player points remain visible. In competitive targeting modes, teammates are not eligible targets.
- Define fixed scoring/penalty constants in one configuration module and capture a snapshot when a game starts.
- Break tied leaderboard positions using number of correct answers, then cumulative response time for correct answers; if still tied, show tied positions except when a unique final winner is needed.

## 7. Game modes

Implement each as an independent module conforming to a shared GameMode contract: metadata, supported question types and team eligibility, settings schema, question selection, event handling, timed phases, scoring, target selection, completion condition, reconnect-safe public/private view and localized instructions. The core engine must not depend on mode-specific UI or contain a growing switch statement for every mode.

The following are gameplay requirements and suggested default values; expose tunable constants through centralized validated configuration.

| Mode | Mechanics and default resolution |
|---|---|
| Point Builder | Five ordinary questions; all correct answers earn a fixed 1,000; incorrect/missing earn zero. |
| Fastest Finger | All players answer; every correct answer receives proportional response-time points using the standard formula. |
| Snap | Display possible answers one at a time (text or image) in a shuffled sequence. Each player gets one red-buzzer attempt per question; correct timing earns speed points based on delay since the correct option appeared. Wrong buzz deducts 250 (floor zero). Server timestamps define the visible-option windows. |
| Pass the Bomb | Each mini-round is a bomb cycle. Randomly select the initial holder; only the holder answers the shared question. A correct answer transfers the bomb to another eligible player, cycling across opposing teams where practical. Correct passes earn 500; wrong answers consume the current question and move to another question for the same holder. A hidden random server deadline (e.g. 15–35 seconds) keeps ticking across passes; the holder when it expires loses 500 points. End that cycle; five cycles by default. Do not reveal the precise deadline on clients. |
| Ask a Friend | Select a rotating active nominator; they choose another eligible player using the moving-avatar picker. Only the selected friend answers the question on the main screen. Both earn 500 if correct, both earn zero if incorrect. In team mode, a friend may be on the same team because this is cooperation, not an attack. |
| Hitman | Each participant starts this round with three local shield/life icons. The first correct answer earns standard speed points and selects an eligible opponent to remove one life; others answering correctly earn speed points too but no attack. Zero lives means spectator until this round ends. Repeat until one survivor (or one surviving team) remains, with a configurable question/safety cap to avoid indefinite matches; if cap reached, rank by lives, then correct answers, then response time and award the round survivor result. This is a special round, not limited to exactly 5 questions. Reset lives and restore all players for the next regular round. Use original harmless arcade shield effects. |
| Point Stealer | Available from round 4. Reveal possible answers sequentially. First correct red buzz gets the right to select an eligible opponent from the moving avatars and transfer up to 200 points (limited to the target’s available balance). All other buzzes earn zero points. |
| Look Before You Leap | Reveal the question and its options gradually; allow locking a color when it becomes available, never allow a nonexistent option to be chosen. Early correct answers earn more (standard time scoring); incorrect answers earn zero. |
| High Stakes | Before showing each question, players choose how many existing points to wager with color buttons (0%, 10%, 25%, 50%). A correct answer returns the reserved wager and adds that amount plus fixed points; incorrect/missing forfeits the wager. A player with zero points can still earn base points. |
| Majority Rules | Require three players. With two players, substitute an unused compatible mode when possible. Present an opinion question with no objectively correct answer. Independently predict the most popular option (each ballot both records the player's vote and acts as their prediction). Reveal the vote distribution after closure; those whose option is tied for highest count earn 500. Exclude missing votes; if nobody votes, award zero. |
| Double or Nothing | Players choose safe or risk before the next question. Safe: retain previous earnings and answer normally. Risk: reserve up to the points earned in their previous question and current balance. Correct returns reserved points plus an equal bonus and standard points; incorrect/missing loses the reserve. |
| Countdown | The animated prize starts at 600 and drops by 60 points per full second until it reaches zero. Correct answers award the value at server receipt time. Incorrect answers earn zero. |
| The Impostor | Select a secret impostor. Show two compatible prompts labelled A and B on the main screen with one shared set of four color-coded options. Privately indicate only the assigned prompt letter (A or B) on each controller, never the question or answer text: all ordinary players get one letter and the impostor receives the other. Randomize which letter is the minority assignment per challenge. Players answer and then vote to identify the impostor using avatars. Correctly identifying the impostor earns 500; an undetected impostor earns 1,000. No player-role assignment is disclosed on the shared screen before reveal. In team mode keep voting separate from hostile point transfers and make the mode available to all participants. |
| Streak Hunter | Correct answers increase a per-round streak and multiply standard points by 1.0, 1.25, 1.5, 1.75, then 2.0 maximum; wrong or timeout resets streak. |

Opponent selection must have a deadline; automatically select a valid opponent at timeout, disclose that choice on the main screen, and reject attacks against teammates, eliminated participants or invalid targets. If no valid target exists, finish that event gracefully without a transfer or life deduction. Mode-dependent timeouts must never stall a room. Use distinct question IDs globally within a room, including every extra question consumed by the bomb, Hitman or final.

### Final — Time Bank

The final starts after all regular-round score tables and cannot award new points. Convert each player's accumulated score into remaining personal answer time. Default conversion: 100 points = 1 second, with no free bonus time. Players beginning at zero are immediately eliminated. In team mode the final is still individual; team standings are frozen at the end of regular scoring and presented separately.

- Everyone still active sees the same sequence of new multiple-choice questions on the main display.
- Each personal clock decreases during actionable question windows; clocks pause during explanations, transitions, previews and global pauses.
- Submitting the correct answer stops that player's personal clock until the next question.
- Submitting an incorrect answer imposes an additional fixed time deduction (default 3 seconds, configurable), locks the answer and lets their clock continue until the next question.
- Starting the next question resumes every surviving clock. Each shared question ends when all surviving participants have answered or the configured per-question deadline is reached; missing answers consume elapsed time.
- A player is permanently eliminated from the final when their clock reaches zero and becomes a spectator.
- The last remaining active player wins immediately. If simultaneous zeroes occur, break ties deterministically using pre-final points, accuracy, cumulative response time and a stable seeded tie-breaker if necessary.
- Do not replenish time for correct answers. Maintain a separate starting-score and final-time field: never overwrite regular scores.
- Final podium ranks the winner first, then eliminated players by reverse elimination order (using documented tie-break rules). If all start at zero, resolve through the same deterministic tie-breaker.
- In case of question exhaustion, pause gracefully and report the inventory error; never repeat a room question to force a winner.

## 8. Question database, seed data and authoring

Use an internal PostgreSQL question bank. Do not require external trivia APIs, runtime AI generation or third-party access at play time.

The editable seed content must live in versioned repository files, preferably:
- `data/questions/questions.json`: canonical seed data.
- `data/questions/assets/`: local image files using stable relative references. Prefer files over Base64 for performance and version control, but support validated embedded Base64 images where useful.
- `data/questions/question.schema.json`: JSON Schema.
- `docs/QUESTION_AUTHORING.md`: authoring guide suitable for humans and AI assistants.
- `scripts/validate-questions.ts` and an idempotent import/seed script.

A conceptual JSON question record:

```json
{
  "id": "science-0001",
  "type": "multiple_choice",
  "category": "science",
  "difficulty": "easy",
  "translations": {
    "pt-PT": {
      "prompt": "Qual é o planeta conhecido como Planeta Vermelho?",
      "options": [
        {"id": "a", "text": "Marte"},
        {"id": "b", "text": "Vénus"},
        {"id": "c", "text": "Júpiter"},
        {"id": "d", "text": "Mercúrio"}
      ],
      "explanation": "Marte tem uma aparência avermelhada devido a óxidos de ferro."
    },
    "en": {
      "prompt": "Which planet is known as the Red Planet?",
      "options": [
        {"id": "a", "text": "Mars"},
        {"id": "b", "text": "Venus"},
        {"id": "c", "text": "Jupiter"},
        {"id": "d", "text": "Mercury"}
      ],
      "explanation": "Mars appears reddish due to iron oxides."
    }
  },
  "correctOptionId": "a",
  "image": null,
  "tags": ["astronomy"]
}
```

Support multiple-choice (exactly 4 unique options), true/false (exactly 2 with stable true/false IDs), opinion (no correct ID), and optional prompt/answer images with descriptive alt text in both languages. Support paired prompts sharing a compatible option set for The Impostor. Provide a documented image record for local asset paths or Base64 bytes, MIME allowlist, limits and validation. Randomize correct answer positions server-side per presentation while maintaining consistent color assignments, except fixed true/false mapping.

Populate an initial bank of at least **300 original, fact-checked bilingual records**, with at least 30 usable records per selected standard category where possible; include dedicated opinion and impostor-compatible content. Suggested categories: general knowledge, history, geography, science and technology, sports, cinema and television, music, videogames, food, and culture. Balance easy/medium/hard and include both text and image-backed questions using original or properly licensed assets with provenance. Do not invent factual claims or fake source references; validate facts and translations, and document verification status.

Use stable question IDs and normalized content fingerprints; reject duplicate questions and ambiguous answers; validate both languages, categories, IDs, explanations, assets and mode suitability. Import upserts by stable IDs and must not reset game history. Track used IDs per room (not only per round or game), including special modes; mark consumption atomically before presenting. When restarting a completed game without closing the room, retain this used-question set. Completely new rooms have independent pools. If eligible questions run low, warn before play and handle unexpected exhaustion without repeats; use other categories only with explicit host opt-in. The final and variable-length rounds require an inventory reserve estimate; do not claim a finite bank can guarantee unlimited unique questions in every configuration.

No separate question-management admin dashboard is needed in V1. Category/difficulty selection happens in room creation; question creation and maintenance happen through the authoring files and import commands. Document how to ask an AI to append valid new bilingual records, run validation/import, and add image assets without modifying existing records unnecessarily.

## 9. Data and persistence

Design Prisma models and migrations for room/game snapshots, games, players, teams, question entities/translations/assets, round/question instances, answers, score ledger/events, final eliminations and game results. Use durable storage for completed history and safe recovery of active state, compatible with Redis coordination. Protect rooms from cross-room data leaks. Anonymous users should not gain access to someone else's history merely by guessing database IDs.

Record start/end date, settings, individual and team standings, answers, correctness, response times, score history and final results. Provide an accessible host-facing History view scoped to its local host credential/authorized rooms, including completed games and lightweight statistics. No account is necessary. Set and document room expiration, active-state retention and history retention policies; permit replaying with same players/configuration while maintaining per-room question uniqueness.

## 10. Networking, validation and reliability

Define typed client/server commands and public/private state snapshots. Include create/join/restore, avatar/team updates, readiness, config, start/pause/resume/end, acknowledgement, answers, buzzes, wagers, target selections, state sync and results. Validate input, payload sizes, avatar content and question asset paths; sanitize display names. Apply rate limits, room isolation, host authorization and replay protection. Use Redis-backed per-room concurrency control and compatible Socket.IO adapter if scaling across replicas; avoid claiming multi-instance correctness without an integration test.

Support simultaneous rooms without shared scores, used-question sets, timers or answer events. Provide cleanup jobs, structured logs with secret redaction, server health endpoints and explicit error/reconnect states.

## 11. Deliverables and acceptance

Create:
1. Complete working source code and original assets.
2. Database schema, migrations, initial bilingual question dataset, JSON Schema and validation/import CLI.
3. `README.md`: prerequisites, exact setup, Docker Compose, LAN URL, internet/reverse proxy, environment configuration, seed/import commands, test commands, room creation and troubleshooting.
4. `docs/QUESTION_AUTHORING.md`: dataset specification, examples for every supported type, AI authoring instructions and validation steps.
5. `docs/GAME_MODES.md`: exact rules and default tuning of every mode, scoring, tie-breaks and team behavior.
6. `docs/ARCHITECTURE.md`: system design, room lifecycle, state machine, module contract, real-time events, data model, deployment/security assumptions.
7. Automated tests and optional local synthetic-player harness for reproducible multiplayer testing.

Acceptance criteria:
- A TV/browser host creates a room and receives a functional QR code and manual code.
- 8 individual phones and 16 phones across 4 teams can join; room capacity, team changes and readiness are enforced.
- Players create avatars and use a four-color controller; shared screen contains game content and scores.
- Host and player refresh/reconnect restore valid state; explicit session replacement invalidates the old connection without score loss or duplicated identities.
- Every requested game mode works end-to-end and has automated rule tests.
- All correct responses earn speed points where applicable, score deductions never go below zero, teammates are immune to hostile targeting, and final time/placements are correct.
- Each round includes an explanation, OK barrier, automated progression, answer reveal and standings.
- No question repeats while a room persists; insufficient question content is handled without hanging.
- Multiple rooms remain isolated, results persist, English and European Portuguese work, and the final podium shows the appropriate placements.
- Test mobile and desktop/TV viewport layouts, duplicate input, stale input, ties, disconnects, timer races, pauses, question exhaustion and concurrent rooms. Verify a Docker Compose deployment from a clean environment. Clearly state what was actually tested versus not tested.

## 12. Implementation approach

Begin by inspecting the target repository and preserving existing work. Produce a short implementation plan and architecture, then implement in logical, testable milestones:
1. Foundation, database and seed validation, configuration and real-time lobby.
2. Authoritative game engine, four-color controller and Point Builder/Fastest Finger.
3. Remaining modular modes and final.
4. Presentation, Gabriel, localization, avatars, audio, history and accessibility.
5. Multi-room isolation, reconnection, production deployment and comprehensive QA.

Keep a progress checklist and run migrations, lint/type checks and relevant tests after each milestone. Do not stop at scaffolding or documentation. If blocked by a genuine ambiguity that materially changes gameplay, ask a focused question; for non-blocking decisions, document assumptions and proceed. At the end, provide a concise report of completed functionality, commands to run the application, test results, remaining risks and any deviations from this specification.
