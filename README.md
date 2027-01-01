# Buzz’a-mos · First playable game

A quiz for one browser or a shared screen with phone controllers. Includes [20 regular modes](docs/GAME_MODES.md), the Time Bank final for room games, replay and private results history. Available in English and European Portuguese.

## Play solo

Open the game address on your phone or computer and choose **Play solo**. Enter a player name (up to 16 characters). Completed matches show this name and score in **Admin → Game history**. Leave **General** selected to mix categories within each game, or pick a specific category for the whole run. Press **Start game**. Each of the five games has five questions. Tap or click one of the four answers at the bottom, or use A–D or 1–4 on a keyboard. Choose **Continue** between games and **Play again** on the results screen.

## Play with a shared screen

Create a room and choose Casual, Classic, Pictor'a'ma or Custom. With one player, the lobby previews a solo lineup that replaces multiplayer rounds automatically. Random draws use distinct modes. To repeat a mode, add it manually in Custom.

## Play on Windows

1. If the server is already running, open its address. Otherwise double-click **Start Buzzamos.cmd** in this folder. Leave the console open while playing. With Node.js 22.13+ installed, the launcher installs dependencies and builds the game if missing. The first installation needs internet access. Already built games run offline on your local network.
2. Connect the host PC, TV and phones to the same trusted network. Open the **TV and phones** address printed on the PC in the TV browser, including `http://` and the port. Or connect the PC by HDMI and open [the local display](http://localhost:3000). Choose fullscreen in the top right.
3. Choose EN or PT, then **Create room**. Game settings lets you set up teams, select or reorder rounds, set difficulty and change counts or timers. Most rounds default to five questions and can be shortened to one. Hitman has an eight-question minimum and ends early when only one player or team remains.
4. Scan the QR on each phone. Alternatively open the same network address, choose **Join room** and enter the six-character code. Choose a name and a preset avatar or draw one. Select a team if required. Each phone taps **Ready**. A host who wants to play needs a separate controller.
5. Press **Start game** on the shared display. Choose from three random categories on the phones. Everyone votes in round one. A tied vote picks randomly from all three choices. In later rounds, including Time Bank, the active player with the fewest points chooses. A random player breaks a tie for last place by making the choice. After 20 seconds the game counts the votes received or picks randomly if nobody responded. After Gabriel explains a round, each active player taps **OK**. When the four choices appear, tap the corresponding position on the phone. The first accepted tap locks. Look at the TV for the answer, explanation and scores.
6. Press **Play again** to keep the room and avoid previous questions. Everyone readies up again. Close the room via the exit icon to return home. The history icon opens completed matches on this browser. To shut down a server started by the launcher press Ctrl+C in its window.

Use a trusted private network. The local game uses HTTP. Default recovery allows someone with the room code and player name to take over that controller during play. To require the existing browser token, set `BUZZ_RECOVERY=token` before starting. TV controls stay separate.

## Room capacity and online monitoring

The default limit is 100 rooms. When full or under sustained load, new hosts see their live queue position and can leave at any time. Keep the tab connected to retain a place. Joining an existing room and reconnecting bypass the queue. [Configure the password, HTTPS proxy, limits and automatic cleanup](docs/STORAGE.md#server-capacity).

## Sponsor breaks

Open **Admin → Sponsors**, add a campaign, upload an image (JPG/JPEG, PNG, GIF or WebP) or video (MP4 or WebM), and preview it. Animated GIFs are supported. For the best fit, use 1920 × 1080 pixels (16:9). Each upload is limited to 40 MB. The editor shows the uploaded file's format, dimensions and size. Check **Enabled** and save to include breaks in new games. By default, games with at least three regular rounds get one break near the midpoint. The host can skip after five seconds. Video duration sets an upper limit and playback ends early if the video finishes.

In **Sponsor audio**, choose the presenter, game language, campaign and line. On HTTPS or localhost, select **Record**, allow microphone access and press **Stop** when finished. Listen to the take, then choose **Record again** or **Use recording**. The latter uploads the clip. Select **Save** to apply it to new games. You can also upload MP3, WAV, OGG, M4A or WebM clips. Each presenter, language and campaign has two slots. A new recording replaces the previous clip in its slot. **Introduction** plays at the start. **Back to the game** plays in full after the ad ends or is skipped, before the next round starts. You can record up to 60 seconds for the return. Campaign recordings take priority over generic sponsor recordings. If neither exists, the presenter stays silent. Sponsor files stay separate from the voice packs.

Campaigns are selected at game start. Dates are inclusive in UTC. Each campaign can appear once per game. Higher weights increase selection probability. Reports count server-side breaks and estimated connected players, not verified video views. The **Link clicks** counter totals clicks on the display and phones for each campaign, including repeat clicks. Refresh the Sponsors page to see updated totals. Debug games and previews are excluded.

The server stores configuration, uploads and reports under `sponsors/` in `BUZZ_CONTENT_DIR` (locally `data/sponsors/`). Back up this directory separately. Git and Docker builds exclude it. Upload files intended for public playback only. Removing a campaign leaves files available for games already in progress.

## Administration

Open [online Admin](https://buzzamos.party/admin) with username **admin** and the server's `BUZZ_ADMIN_PASSWORD` (at least 16 characters). The admin tools share a 12-hour browser session. Choose **Log out** on Admin to end it. The HTTPS proxy must set the forwarded protocol and preserve the configured public host. Keep the internal server port private.

To give contributors limited access at `/admin`, set `BUZZ_ADMIN_PASSWORD` and add a single line like this to the server's private `.env`. Replace both placeholders with different random passwords of at least 16 characters. Restart the server or recreate the Compose game container.

```dotenv
BUZZ_CONTRIBUTORS='[{"name":"writer","role":"questions","password":"<writer>"},{"name":"speaker","role":"voices","password":"<speaker>"}]'
```

- **questions** opens Library to create and edit the account's own text and picture questions. Only the admin can delete questions or manage shared categories and imports.
- **voices** opens Host to create multiple packs. Contributors see and manage only their own packs in Host. Admins see every pack and its creator or package author when available. The admin controls presenters and defaults. Players can hear published recordings.

Usernames are case-sensitive and identify owners. Keep them stable when rotating passwords. Remove an account to revoke access and avoid reusing its username for someone else. The admin retains full access, including to all pre-existing content. Leave `BUZZ_CONTRIBUTORS` empty to disable contributor logins.

If contributor settings are invalid, the game still starts and all contributor logins stay disabled. A valid admin password continues to work. Check `docker logs --tail 60 buzzamos-game-1` for the configuration warning. Entry numbers start at 1. Correct the private `.env` file and recreate the game container to reload the settings. Keep passwords and the full JSON out of support messages.

In **Host**, choose **Default presenter** and **Save defaults**. A changed default takes precedence over a previous browser choice when the game next loads. Players can still cycle through hosts.

Compose initializes the `admin_content` volume from the packaged library, recordings, host and game settings on first use. Back up this volume alongside PostgreSQL. Rebuilding the image preserves these edits and does not replace them with repository changes.

Double-click **Start Buzzamos.cmd** and open [Admin](http://localhost:3000/admin) on the same PC. You can also use the **Admin** link beside the language selector on the local game screen. If you have an older server running, stop it first and run `npm.cmd run play` to rebuild and restart.

- [Sponsors](http://localhost:3000/sponsors) manages commercial breaks, sponsor recordings and campaign reports.
- [Host](http://localhost:3000/host) manages presenters and recordings. Local bookmarks for `/gabriel` and `/presenter` redirect here.
- [Library](http://localhost:3000/library) manages questions, answers, pictures and categories.
- [Import](http://localhost:3000/import) downloads the offline Creator and reviews incoming ZIP files.
- [Game config](http://localhost:3000/game_config) sets the timers and English and Portuguese explanations for each of the 20 regular games and the Time Bank final.

Choose a game, edit its settings and select **Save changes**. Under **Scoring**, set **Points** for that mode. This sets the fixed reward, speed maximum, starting prize or theft limit. Wagers and streak bonuses apply afterwards. In The Impostor, escaping pays twice the detection reward. Pass the Bomb defaults to zero points for a successful pass. Time Bank uses accumulated points. New rooms and solo games use the saved values. The first option starts the answer clock. **Delay before options** gives players time to read the question first. **Time between options** controls how quickly choices appear. Snap, Visual Snap and Point Stealer give players at least 30 seconds. They randomly rotate only the question’s four choices, schedule at least three appearances of the correct choice and keep misses private. Point Stealer ends the question at the first correct buzz or when everyone has missed. **Answer reading time** keeps the result and explanation on screen after answers close. Use **Restore defaults** and save to reset just the selected game.

Select **Preview** to try one library question with the timings and explanation currently in the form. Click an option, buzz when prompted, or wait for time to run out. Pause to inspect the screen or replay the same question. Close the preview to keep editing. It skips multiplayer turns and the bomb fuse, leaves your changes unsaved and creates no room or history entry.

The server stores edits in `data/game_config.json`. New rooms and solo games use the saved defaults. Existing rooms keep their settings through replays and reconnects. Hosts can still override the question time in Custom. The game guide uses the latest saved explanations. Recorded voice clips are managed separately in Host.

Use the localhost address even on the host PC. The Wi-Fi address is for playing. Without a configured password only local development tools are available. Keep `dist-admin/` out of public static hosting. The game reads the committed host settings, questions and recordings. Players can hear shared recordings and anyone with repository access can read the committed content.

## Share Buzzamos Creator

1. On the host, open [Import](http://localhost:3000/import) from Admin and choose **Download Creator**. Send `Buzzamos-Creator.zip` to your friend. The ZIP contains the offline editor, instructions and an empty package. The game, existing answers and recordings stay on your computer.
2. Your friend extracts the entire folder, opens `Creator.html` in a desktop browser, clicks **Open folder** and selects the extracted folder. Allow editing when prompted. They enter a name and contributor, add text or picture questions and optionally open the voice studio. Each package can include one English or European Portuguese voice pack. Use **My packages** to create another.
3. Use **Save to folder** and wait for confirmation, then zip the whole folder and send it back. Alternatively, **Save New Zip File** produces the same layout without needing folder access. **Load Previous Zip** reopens the downloaded copy. The files include even inactive recordings. Remove private media before sharing. Browser drafts are a convenience, so always keep a folder or ZIP backup.
4. On the local development server, open **Import** and choose the returned ZIP, or put it in `imports/` and refresh the page. Finish any games before applying changes. Review the counts and questions, then choose **Import package**. Questions and generated picture frames are saved in `data/library/`. Active takes are saved in `data/gabriel/`. A partial voice pack becomes selectable after all required situations have at least one active take.
5. To update a contribution, reopen the previous folder or ZIP in Creator, edit and save again. The package ID survives renaming. Each save increments its revision. **Replace previous version** overwrites that package's local edits and removes questions and recordings missing from the new revision. Unrelated packages and shared categories stay in place. The same or older revision is rejected. Starting a new package creates a different ID.

The ZIP limit is 200 MB, with up to 1,000 questions and 1,000 audio takes. Creator accepts recordings up to 60 seconds and 20 MB each. Use **Upload audio** if microphone access is unavailable. The Library picture limits below also apply. Build the distributable with `npm run build` or regenerate only `dist-admin/Buzzamos-Creator.zip` with `npm run build:creator`.

## Question library

### Transfer the question database

In **Admin → Library**, choose **Export question database**. The ZIP contains `database.json` with the full active library in both languages, categories, answers and social prompts, plus a PNG in `images/` for each picture question. Search filters do not affect the export. These are the images stored by the game. Keep original high-resolution uploads separately. Store the ZIP privately because it includes correct answers.

On the destination server, choose **Import question database** in the Library and select the ZIP (up to 200 MB). Review the counts and finish active games before confirming. By default only new question IDs and missing categories are added. To apply edits to matching IDs and restore entries deleted on the destination, select the overwrite checkbox. Questions absent from the ZIP stay on the destination. Social prompts must match the built-in set. Game settings, recordings, Creator package history and player data are separate.

### Edit questions

On the computer running the game, open [Question library](http://localhost:3000/library) directly. The library API accepts local requests only because it includes the answers. Search text, pictures or social prompts and open an entry to see its details.

Choose **Add question**. For text, enter four distinct answers and mark the correct one. For pictures, upload a JPG, PNG or WebP up to 5 MB and 25 megapixels, with the subject near the centre. Give it a short answer name for Visual Snap. Pixel Reveal and Zoom Out also support a custom prompt and three wrong answers. Pictures support every built-in and custom category. Automatic choices come from the main category first, with other pictures filling any gaps.

Your wording is used in both languages. New entries join the selected category automatically. Your questions can appear when players pick a matching category. Use picture modes for uploaded pictures.

Choose **New category** in the Library to create a name shared by both languages. Open an existing text question and select **Edit categories**. For a picture, select **Edit question**. Tick any **Additional categories** and save. Pictures use their main category for automatic alternatives. New categories can appear in the draw when they have enough eligible questions. A question shared across rounds can only be used once per match.

Under **Pictures**, open a built-in or uploaded question and choose **Edit question**. Change the picture, prompt or correct answer. Select **Choose the three wrong answers** to write the other choices for Pixel Reveal and Zoom Out. Visual Snap also prioritises the main category. Choose **Save changes** to update the existing question and include it in **My questions**.

The local server saves questions, edited answers, categories, pictures and deletions in `data/library/`. These files travel with the game through Git. Deleting a built-in question records its ID here so the original dataset stays intact. The game database and room history remain separate. Earlier versions stored edits beside the database in `.buzzamos/library/`. Keep any old files as a backup and merge missing entries before discarding them.

New uploads fit inside a 432 × 432 frame with their original proportions. To upgrade an older 144 × 144 upload, replace it with the original file. Keep your originals separately.

## Host

Open [Host](http://localhost:3000/host). Choose **New presenter**, select an animated avatar and specify a name and optional English and Portuguese voice packs. Preview the poses and Point Stealer disguise, then choose **Save presenter**. The server writes the profile to `data/host.json`. To include a profile marked **Browser only**, open it in the original browser and save it again.

Choose **Default presenter** and click **Save defaults**. Include `data/host.json` and the matching recordings in your Git commit. The arrows below the presenter on the home screen switch between hosts. A robot icon indicates gibberish. A flag shows the language of a recorded pack. Changing the page language keeps the same presenter and voice.

Download the [Portuguese recording script](docs/Gabriel-pt-PT.txt) or [English recording script](docs/Gabriel-en.txt). In **New voice pack**, select the script language and attach a ZIP of MP3s. Replace X with 1, 2, 3 and so on. A file without a number counts as take 1. Subfolders are supported. Each clip can be up to 60 seconds and 20 MB. The archive can contain up to 1,000 clips and 200 MB compressed or expanded. Partial packs can be completed in the studio.

On the Host page, choose **New voice pack**, give it a name and choose English or Portuguese. Open a situation, record with the microphone or upload audio, then preview and name your take and choose **Save phrase**. Microphone recording needs localhost or HTTPS and browser permission. Use short phrases because a change of scene can cut off playback. The limit is 60 seconds and 20 MB per take.

A green check marks recorded situations. There are 54 situations. The 52 original ones need an active take before you can assign a pack. The two category prompts are optional for compatibility. Open the pack to record a group vote and an individual choice. Both recording scripts are included in Creator ZIPs. A missing or unreadable clip leaves the recorded host silent for that cue. The home screen shows one entry per assigned language with the presenter’s name, avatar and language flag. Unassigned packs and profiles without a complete pack stay in the studio. The five built-in hosts remain available with gibberish.

**Save phrase** and ZIP imports also write mono WAV files to `data/gabriel/`. Each filename carries the pack, language, situation and take ID. Anyone with access to the game can hear these recordings.

For older recordings, open the same browser profile and address you used to record them. On the pack card or in the editor, click **Add all to project**. This copies all missing active takes, including alternate recordings. After an interruption, click again to resume. **Remove from project** keeps the original in your browser. The Active checkbox changes playback on this browser only. Deleting a shared take on localhost removes both copies after confirmation. Previously published files may remain in Git history.

To make a pack selectable on other displays, include at least one project recording per situation. Gabriel picks a random active take for the selected pack and avoids immediate repeats when possible. Browser choices stay local.

## Sharing local content

Review the changed files with `git status`. Stage new files as well as edits and deletions, commit them and push. For a content-only update, use `git add -A -- data`, review `git diff --cached --stat`, then run `git commit -m "Update game content"` and `git push`. Saving in the app never pushes to GitHub. Restart the game server after pulling new Library files.

## Picture rounds

In the lobby, open **Game modes** to change the lineup without leaving the room. Choose **Pictor'a'ma** for six picture rounds followed by Time Bank. You can also add individual picture rounds under **Game settings → Mode**.

The TV shows the clues. Use the four colors on your phone for the first two rounds and the red buzzer for Visual Snap. The 120 [Twemoji illustrations](data/pictures/ATTRIBUTION.md) are bundled locally and cover animals, food, flags, transport, sports and objects. Choose **Science** to identify molecules, plant parts, organs, leg bones, parts of a neuron, planets, other space objects and rocket parts in [32 original diagrams](data/pictures/ATTRIBUTION.md#science-diagrams).

## Default game

Open **Game settings → Mode** to change either round or add more. Majority Rules and The Impostor need at least three players. With two players, the game replaces them automatically, preferring unused modes. Majority Rules and The Impostor share a separate pool of 20 bilingual prompt sets. For all scoring rules see [Game modes](docs/GAME_MODES.md).

| Round | Play |
|---|---|
| Point Builder | Correct answers earn 1,000. Wrong and missing answers earn zero. |
| Fastest Finger | Every correct answer earns between 200 and 1,000 based on server receipt time. Halfway through the window earns 600. |
| Time Bank | Each 100 points buys one second. There is no free time. Correct answers stop that clock until the next question. Wrong answers lock and subtract ten seconds while the clock continues. Clocks run at 125% by default during answer windows. Game config controls clock speed and the Pass the Bomb fuse range (20–60 seconds by default). |

The default normal and final windows are 12 seconds. All surviving players answering closes the window early. At zero time you become a spectator. A sole survivor wins. The final can resolve immediately if only one person has points. Simultaneous final eliminations are ordered by regular score, correct count, total correct response time and a stored random order. The team podium uses regular team totals. The final is always individual.

A new room has **1,512 bilingual multiple-choice questions** across 17 categories, including [386 Open Trivia DB adaptations under CC BY-SA 4.0](docs/QUESTION_AUTHORING.md#open-trivia-db-import). The lobby checks overlapping filters together. The final draws from all remaining stock and can run out in an unusually long match. In that case the game reports the shortage without repeating questions or inventing a winner. A replay keeps room exclusions while enough questions remain to start. If necessary, it reopens the pool for the next match.

**Admin → Question rotation** shows global counts, the percentage of matches featuring each question, last appearance and accuracy for submitted answers to resolved questions. A match counts from its first displayed question, even if abandoned. Debug sessions, previews in the editor and unshown deck entries are excluded. Tracking starts after this update. Reset clears the global and per-host rotation records while keeping match results and the current room's exclusions.

Each host browser shares its rotation across rooms and solo games using the existing host token. With the same filters, unseen questions come first. The last three matches are avoided whenever possible, then lower counts and older appearances take priority. Ties keep the shuffled order. The local admin can set the interval from 0 to 100 matches. Changes apply to new matches. Clearing browser storage starts a new host history.

The text bank includes 58 Logic questions, 94 Physics questions and 281 Science questions. Science includes 50 questions about the human body and 60 about space and rockets. Categories overlap. The same question can appear under several filters but only once in a match.

- **Movies** includes Harry Potter, The Lord of the Rings, Star Wars, Dune (2021), Interstellar, 300, The Terminator, Jurassic Park, The Goonies, Predator, Jaws, Gladiator and a Disney movie mix.
- **TV series** includes Supernatural, Friends, How I Met Your Mother, The Big Bang Theory, ALF, DuckTales (1987), He-Man (1983), ThunderCats (1985) and Anime.

Choosing **General** mixes categories within the round, including in picture games, social games and Time Bank. The draw prioritizes categories with enough unused questions for the round. If fewer than three qualify, a **+ mix** choice starts with that category and fills remaining slots from the same mode. If fewer than three categories have any usable questions, only those available appear. Time Bank starts with the chosen category and continues with other unused questions if needed. Social prompts use their own pool.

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

`npm.cmd run play` builds then starts the server. `npm.cmd start` serves an existing build. For frontend editing use `npm.cmd run dev` on localhost with the server already running on port 3000. For a public deployment, use `npm run build:game` and set `NODE_ENV=production` when starting the server.

~~~powershell
npm.cmd run check
npm.cmd run test:server
npm.cmd run build
npm.cmd run test:e2e
~~~

`npm.cmd test` runs all four plus validation. The browser suite uses installed Chrome on Windows. On other platforms install Chromium with `npx playwright install chromium`. The suite starts its own temporary server on port 3099, with in-memory SQLite and accelerated timing. Do not set BUZZ_FAST for play.

### Concurrent room test

Run `npm.cmd run test:load` to start a separate local server with a temporary SQLite file. The test connects 120 hosts and 800 simulated controllers over WebSockets, votes on categories, answers five Point Builder questions in synchronized bursts and verifies rosters, scores and standings. Twenty hosts wait through the round. The test raises the live limit to 110, verifies the first ten admissions, removes two waiting hosts by cancellation and disconnect, then closes eight rooms one at a time to verify queue order and the capacity ceiling. It uses normal game timing and the browser's update logic. It prints command acknowledgment times in milliseconds, JSON view payload sizes, server CPU time, peak memory and event loop delay.

Only the test server raises the per-IP admission limits to fit the entire run on loopback. The normal server allows 60 creates, 100 joins and 300 room lookups per IP per minute. A venue sharing a public IP or a deployment behind a proxy may hit these limits. Test the actual network and media downloads separately before an event. The simulation does not render pages or play media.

Browsers cache versioned assets and voice recordings, merge changes to their own view and animate timers and Countdown prizes locally. Reconnecting devices receive a fresh view. The server validates commands and scores them using receipt times. Simultaneous player actions can share a room checkpoint. SQLite groups independent checkpoints into a transaction and acknowledges successful inputs after commit.

- [Question files, verification notes and authoring](docs/QUESTION_AUTHORING.md)
- [Artwork credits, source files and prompts](docs/ART.md)
- [Phase 4 progress and verification](docs/PHASE_4.md)
- [Original plan and later milestones](BUZZAMOS_PLAN.md)

