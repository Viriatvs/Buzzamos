# Buzz’a-mos · First playable game

A quiz for one browser or a shared screen with phone controllers. Includes [20 regular modes](docs/GAME_MODES.md), the Time Bank final for room games, replay and private results history. Available in English and European Portuguese.

## Play solo

Open the game address on your phone or computer and choose **Play solo**. Pick a category or leave **Random** selected to let the game choose one for the whole run. Press **Start game**. Each of the five games has five questions. Tap or click one of the four answers at the bottom, or use A–D or 1–4 on a keyboard. Choose **Continue** between games and **Play again** on the results screen.

## Play with a shared screen

Create a room and choose Casual, Classic, Pictor'a'ma or Custom. With one player, the lobby previews a solo lineup that replaces multiplayer rounds automatically. Random draws use distinct modes. To repeat a mode, add it manually in Custom.

## Play on Windows

1. If the server is already running, open its address. Otherwise double-click **Start Buzzamos.cmd** in this folder. Leave the console open while playing. With Node.js 22.13+ installed, the launcher installs dependencies and builds the game if missing. The first installation needs internet access. Already built games run offline on your local network.
2. Connect the host PC, TV and phones to the same trusted network. Open the **TV and phones** address printed on the PC in the TV browser, including `http://` and the port. Or connect the PC by HDMI and open [the local display](http://localhost:3000). Choose fullscreen in the top right.
3. Choose EN or PT, then **Create room**. Game settings lets you set up teams, select or reorder rounds, set difficulty and change counts or timers. For a short trial, set each round to one question. The default game has five questions per regular round.
4. Scan the QR on each phone. Alternatively open the same network address, choose **Join room** and enter the six-character code. Choose a name and a preset avatar or draw one. Select a team if required. Each phone taps **Ready**. A host who wants to play needs a separate controller.
5. Press **Start game** on the shared display. Choose from three random categories on the phones. Everyone votes in round one. A tied vote picks randomly from all three choices. In later rounds, including Time Bank, the active player with the fewest points chooses. A random player breaks a tie for last place by making the choice. After 20 seconds the game counts the votes received or picks randomly if nobody responded. After Gabriel explains a round, each active player taps **OK**. When the four choices appear, tap the corresponding position on the phone. The first accepted tap locks. Look at the TV for the answer, explanation and scores.
6. Press **Play again** to keep the room and avoid previous questions. Everyone readies up again. Close the room via the exit icon to return home. The history icon opens completed matches on this browser. To shut down a server started by the launcher press Ctrl+C in its window.

Use a trusted private network. The local game uses HTTP. Default recovery allows someone with the room code and player name to take over that controller during play. To require the existing browser token, set `BUZZ_RECOVERY=token` before starting. TV controls stay separate.

## Question library

On the computer running the game, open [Question library](http://localhost:3000/library) directly. The library API accepts local requests only because it includes the answers. Search text, pictures or social prompts and open an entry to see its details.

Choose **Add question**. For text, enter four distinct answers and mark the correct one. For pictures, upload a JPG, PNG or WebP up to 5 MB and 25 megapixels, with the subject near the centre. Give it a short answer name for Visual Snap. Pixel Reveal and Zoom Out also support a custom prompt and three wrong answers. Pictures support every built-in and custom category. Automatic choices come from the main category first, with other pictures filling any gaps.

Your wording is used in both languages. New entries join the selected category automatically. Your questions can appear when players pick a matching category. Use picture modes for uploaded pictures.

Choose **New category** in the Library to create a name shared by both languages. Open an existing text question and select **Edit categories**. For a picture, select **Edit question**. Tick any **Additional categories** and save. Pictures use their main category for automatic alternatives. New categories can appear in the draw when they have enough eligible questions. A question shared across rounds can only be used once per match.

Under **Pictures**, open a built-in or uploaded question and choose **Edit question**. Change the picture, prompt or correct answer. Select **Choose the three wrong answers** to write the other choices for Pixel Reveal and Zoom Out. Visual Snap also prioritises the main category. Choose **Save changes** to update the existing question and include it in **My questions**.

The local server saves questions, edited answers, categories, pictures and deletions in `data/library/`. These files travel with the game through Git. Deleting a built-in question records its ID here so the original dataset stays intact. The game database and room history remain separate. Earlier versions stored edits beside the database in `.buzzamos/library/`. Keep any old files as a backup and merge missing entries before discarding them.

New uploads fit inside a 432 × 432 frame with their original proportions. To upgrade an older 144 × 144 upload, replace it with the original file. Keep your originals separately.

## Presenter settings

Open [Presenter settings](http://localhost:3000/presenter) directly on your display. Choose **New presenter**, select an animated avatar and specify a name and optional English and Portuguese voice packs. Preview the poses and Point Stealer disguise before saving. Older profiles with uploaded images use Gabriel's animations until you choose another avatar. The arrows below the presenter on the home screen switch profiles before room creation. The EN/PT menu controls the page, the host’s speech and the flag. Switching languages keeps the same host. Profiles and selection stay in the display browser.

Download the [Portuguese recording script](docs/Gabriel-pt-PT.txt) or [English recording script](docs/Gabriel-en.txt). In **New voice pack**, select the script language and attach a ZIP of MP3s. Replace X with 1, 2, 3 and so on. A file without a number counts as take 1. Subfolders are supported. Each clip can be up to 60 seconds and 20 MB. The archive can contain up to 1,000 clips and 200 MB compressed or expanded. Partial packs can be completed in the studio.

Open [Gabriel](http://localhost:3000/gabriel) directly in the browser you use for the game display. Choose **New voice pack**, give it a name and choose English or Portuguese. Open a situation, record with the microphone or upload audio, then preview and name your take and choose **Save phrase**. Microphone recording needs localhost or HTTPS and browser permission. Use short phrases because a change of scene can cut off playback. The limit is 60 seconds and 20 MB per take.

Choose the default voice pack for each language in the studio. A green check marks recorded situations, and the progress bar counts situations with an active recording. Only complete packs can be selected. A host uses its assigned pack or a matching host name in the selected language, then the language default. Without a usable recording, the game tries an installed voice in that language, then falls back to animated gibberish. Older unnamed recordings appear under **Gabriel** for their language.

On the local development server at [localhost](http://localhost:3000/gabriel), **Save phrase** and ZIP imports also write mono WAV files to `data/gabriel/`. Each filename carries the pack, language, situation and take ID. Anyone with access to the game can hear these recordings. Production and remote browsers can save personal copies only.

For older recordings, open the same browser profile and address you used to record them. Open each pack and choose **Copy active phrases to project** to copy missing active takes. This also retries interrupted imports. **Remove from project** keeps the original in your browser. The Active checkbox changes playback on this browser only. Deleting a shared take on localhost removes both copies after confirmation. Previously published files may remain in Git history.

To make a pack selectable on other displays, include at least one project recording per situation. Gabriel picks a random active take for the selected pack and avoids immediate repeats when possible. Browser choices stay local.

## Sharing local content

Review the changed files with `git status`. Stage new files as well as edits and deletions, commit them and push. For a content-only update, use `git add -A -- data`, review `git diff --cached --stat`, then run `git commit -m "Update game content"` and `git push`. Saving in the app never pushes to GitHub. Restart the game server after pulling new Library files.

## Picture rounds

In the lobby, open **Game modes** to change the lineup without leaving the room. Choose **Pictor'a'ma** for six picture rounds followed by Time Bank. You can also add individual picture rounds under **Game settings → Mode**.

The TV shows the clues. Use the four colors on your phone for the first two rounds and the red buzzer for Visual Snap. The 120 [Twemoji illustrations](data/pictures/ATTRIBUTION.md) are bundled locally and cover animals, food, flags, transport, sports and objects.

## Default game

Open **Game settings → Mode** to change either round or add more. The Impostor needs three players. Majority Rules and The Impostor share a separate pool of 20 bilingual prompt sets. For all scoring rules see [Game modes](docs/GAME_MODES.md).

| Round | Play |
|---|---|
| Point Builder | Correct answers earn 1,000. Wrong and missing answers earn zero. |
| Fastest Finger | Every correct answer earns between 200 and 1,000 based on server receipt time. Halfway through the window earns 600. |
| Time Bank | Each 100 points buys one second. There is no free time. Correct answers stop that clock until the next question. Wrong answers lock and subtract three seconds while the clock continues. Only active answer windows consume time. |

The default normal and final windows are 12 seconds. All surviving players answering closes the window early. At zero time you become a spectator. A sole survivor wins. The final can resolve immediately if only one person has points. Simultaneous final eliminations are ordered by regular score, correct count, total correct response time and a stored random order. The team podium uses regular team totals. The final is always individual.

A new room has **976 bilingual multiple-choice questions** across 17 categories. The lobby checks overlapping filters together. The final draws from all remaining stock and can run out in an unusually long match. In that case the game reports the shortage without repeating questions or inventing a winner. Open a new room for a fresh pool.

Logic has 57 questions, Physics has 53 and Science has 81. Categories overlap. The same question can appear under several filters but only once in a match.

- **Movies** includes Harry Potter, The Lord of the Rings, Star Wars, Dune (2021), Interstellar, 300, The Terminator, Jurassic Park, The Goonies, Predator, Jaws, Gladiator and a Disney movie mix.
- **TV series** includes Supernatural, Friends, How I Met Your Mother, The Big Bang Theory, ALF, DuckTales (1987), He-Man (1983), ThunderCats (1985) and Anime.

The draw prioritizes categories with enough unused questions for the round. If fewer than three qualify, a **+ mix** choice starts with that category and fills remaining slots from the same mode. If fewer than three categories have any usable questions, only those available appear. Time Bank starts with the chosen category and continues with other unused questions if needed. Social prompts use their own pool.

## Troubleshooting

- If the QR fails, open the displayed address on a phone first. The PC must stay awake with the server running. Turn off guest-network isolation or move all devices to one private Wi-Fi. A work VPN can interfere. Check whether the operating system permits Node.js on the intended private network. There is no need to forward ports through your router.
- If the network changes, restart the server to see the current address. If the wrong adapter is chosen, set `$env:PUBLIC_URL = 'http://YOUR-LAN-IP:3000'` in PowerShell before starting. Never use localhost on a phone.
- If the TV browser is too old for the game, use a laptop and HDMI. Direct TV support depends on browser features. If the sound is muted, interact with the display and open the speaker controls. Reduced motion is available there too. Vibration and wake lock depend on device and browser support.
- Refresh the same URL on a dropped phone or display. When a display goes away during a match the server pauses after its grace period. Resume on the original display. A missing controller can be skipped at an OK prompt after a 20-second grace period once connected players have confirmed.
- Run a single game server per database. Read [storage and deployment](docs/STORAGE.md) for SQLite recovery, Docker Compose with PostgreSQL and Redis, reverse proxy, retention and backup instructions.

## Development

From this directory in PowerShell, with Node.js 22.13+ and npm installed, run the following for a clean install.

~~~powershell
npm.cmd ci
npm.cmd run validate
npm.cmd run play
~~~

`npm.cmd run play` builds then starts the server. `npm.cmd start` serves an existing build. For frontend editing use `npm.cmd run dev` with the server already running on port 3000. Use the production build for TV testing and LAN matches.

~~~powershell
npm.cmd run check
npm.cmd run test:server
npm.cmd run build
npm.cmd run test:e2e
~~~

`npm.cmd test` runs all four plus validation. The browser suite uses installed Chrome on Windows. On other platforms install Chromium with `npx playwright install chromium`. The suite starts its own temporary server on port 3099, with in-memory SQLite and accelerated timing. Do not set BUZZ_FAST for play.

- [Question files, verification notes and authoring](docs/QUESTION_AUTHORING.md)
- [Artwork credits, source files and prompts](docs/ART.md)
- [Phase 4 progress and verification](docs/PHASE_4.md)
- [Original plan and later milestones](BUZZAMOS_PLAN.md)

