# Phase 4 delivery checklist

## Complete for the first playtest

- [x] TypeScript, React, Vite, Tailwind, Express, Socket.IO, version lock and a local SQLite database. Optional Prisma migration, PostgreSQL and Redis mirror for a single server.
- [x] QR and manual join, avatar presets and drawing, readiness, lobby removal, team seats, session replacement, reconnect, configuration and distinct question planning.
- [x] A 120-record English and European Portuguese text question bank, validation and import at startup. No external service needed for trivia.
- [x] Point Builder and Fastest Finger with configurable round order, timers, counts, filters, automatic question progression, score updates, reveal explanations and standings.
- [x] Time Bank, spectator state, final placement, team results, replay without repeats and completed results history.
- [x] Original rooftop skyline, Gabriel sprite poses, animated arcade cabinets, light beams, countdown effects, music, sound cues, mute, reduced motion, fireworks and podium.

## Verification

- TypeScript, question validation, production build and ten backend tests passed. Tests include 8 individual and 16 team sockets in simultaneous rooms, duplicate/stale actions, timer boundaries, isolation, replay and restart recovery.
- Two Playwright tests passed with installed Chrome. One ran two mobile contexts through the default two five-question rounds, final, podium, replay and history using faster test clocks. The second exercised language, team changes and replacement.
- A separate run used normal timers, one question per regular round and two browser controllers on the same PC. Both controllers opened the LAN URL from the QR payload. The game reached the individual podium. The display also restored a ready lobby after refresh.
- Inspected the shared display at 1280 × 720, including a 16-controller match. Checked phone layouts at 390 × 844, 320 × 568 and landscape 780 × 380. An actual camera scan, sound quality on TV speakers, physical phone haptics, screen sleep behavior and a separate TV browser still need a living-room test.
- Prisma generation and schema checks and Compose configuration validation passed. The Docker engine was offline. The PostgreSQL and Redis path has not been run end to end.

## Deliberate limits

The shared engine currently implements three modes directly. The remaining twelve regular modes, deeper mode abstraction, larger image-backed and independently reviewed question library, detailed historical analytics, selectable PIN or host approval, production-scale operation and broader device testing belong to later milestones. The local game uses one authoritative process. Voice narration is omitted. Gabriel uses on-screen text, sprite animation and sound cues. Regular points are preserved separately from final time. The 120 questions are reviewed starter material without an independent bilingual editorial pass.

