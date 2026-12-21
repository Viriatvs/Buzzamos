# Buzz’a-mos · First playable game

A party quiz for a TV or laptop and one or more phone browsers. Includes [20 regular modes](docs/GAME_MODES.md), the Time Bank final, replay and private results history. Available in English and European Portuguese.

Create a room and choose Casual, Classic, Pictor'a'ma or Custom. With one player, the lobby previews a solo lineup that replaces multiplayer rounds automatically. Random draws use distinct modes. To repeat a mode, add it manually in Custom.

## Play on Windows

1. If the server is already running, open its address. Otherwise double-click **Start Buzzamos.cmd** in this folder. Leave the console open while playing. With Node.js 22.13+ installed, the launcher installs dependencies and builds the game if missing. The first installation needs internet access. Already built games run offline on your local network.
2. Connect the host PC, TV and phones to the same trusted network. Open the **TV and phones** address printed on the PC in the TV browser, including `http://` and the port. Or connect the PC by HDMI and open [the local display](http://localhost:3000). Choose fullscreen in the top right.
3. Choose EN or PT, then **Create room**. Game settings lets you set up teams, select or reorder rounds, filter the question bank and change counts or timers. For a short trial, set each round to one question. The default game has five questions per regular round.
4. Scan the QR on each phone. Alternatively open the same network address, choose **Join room** and enter the six-character code. Choose a name and a preset avatar or draw one. Select a team if required. Each phone taps **Ready**. A host who wants to play needs a separate controller.
5. Press **Start game** on the shared display. After Gabriel explains a round, each active player taps **OK**. When the four choices appear, tap the corresponding position on the phone. The first accepted tap locks. Look at the TV for the answer, explanation and scores.
6. Press **Play again** to keep the room and avoid previous questions. Everyone readies up again. Close the room via the exit icon to return home. The history icon opens completed matches on this browser. To shut down a server started by the launcher press Ctrl+C in its window.

Use a trusted private network. The local game uses HTTP. Default recovery allows someone with the room code and player name to take over that controller during play. To require the existing browser token, set `BUZZ_RECOVERY=token` before starting. TV controls stay separate.

## Question library

On the computer running the game, open [Question library](http://localhost:3000/library) from the home screen. The library API accepts local requests only because it includes the answers. Search text, pictures or social prompts and open an entry to see its details.

Choose **Add question**. For text, enter four distinct answers and mark the correct one. For pictures, upload a JPG, PNG or WebP up to 5 MB and 25 megapixels, with the subject near the centre. Give it a short answer name for Visual Snap. Pixel Reveal and Zoom Out also support a custom prompt and three wrong answers. If omitted, the game chooses alternatives from that picture category.

Your wording is used in both languages. New entries join the selected category automatically. For a round with only your additions, select **Game settings → Category → My questions** and set the question count to fit your collection. Use a picture mode for uploaded pictures. The final still draws from the full unused text pool.

Back up the `.buzzamos/library` folder along with your database. If you set a custom SQLite path, the library folder sits beside that file. Images are saved as game frames at up to 144 × 144 pixels. Keep your original images separately.

## Picture Mix

Choose **Game settings → Picture Mix → Save settings** to replace the regular rounds with Pixel Reveal, Zoom Out and Visual Snap. Each has five questions with 12 seconds per question. Time Bank follows as usual. You can also add any picture round individually under **Mode**.

The TV shows the clues. Use the four colors on your phone for the first two rounds and the red buzzer for Visual Snap. The 120 [Twemoji illustrations](data/pictures/ATTRIBUTION.md) are bundled locally and cover animals, food, flags, transport, sports and objects.

## Default game

Open **Game settings → Mode** to change either round or add more. The Impostor needs three players. Majority Rules and The Impostor share a separate pool of 20 bilingual prompt sets. For all scoring rules see [Game modes](docs/GAME_MODES.md).

| Round | Play |
|---|---|
| Point Builder | Correct answers earn 1,000. Wrong and missing answers earn zero. |
| Fastest Finger | Every correct answer earns between 200 and 1,000 based on server receipt time. Halfway through the window earns 600. |
| Time Bank | Each 100 points buys one second. There is no free time. Correct answers stop that clock until the next question. Wrong answers lock and subtract three seconds while the clock continues. Only active answer windows consume time. |

The default normal and final windows are 12 seconds. All surviving players answering closes the window early. At zero time you become a spectator. A sole survivor wins. The final can resolve immediately if only one person has points. Simultaneous final eliminations are ordered by regular score, correct count, total correct response time and a stored random order. The team podium uses regular team totals. The final is always individual.

A new room has **420 bilingual multiple-choice questions** across 15 categories. The lobby checks overlapping filters together. The final draws from all remaining stock and can run out in an unusually long match. In that case the game reports the shortage without repeating questions or inventing a winner. Open a new room for a fresh pool.

Under **Game settings → Category**, Logic and Physics have 15 questions each. Movies and TV series each let you mix titles or pick one for a round. Each title has ten questions across three difficulty levels.

- **Movies** includes Star Wars, Dune (2021), Interstellar and 300.
- **TV series** includes Supernatural, Friends, How I Met Your Mother, The Big Bang Theory and ALF.

For a themed round, choose **Game settings → Category → Nerd**. Keep **Mix all topics** for variety or choose The Lord of the Rings, Harry Potter, Anime, Video games or Other books. Set each regular round independently. With a fresh pool and all difficulties, a five-question mixed Nerd round draws once from each topic. Narrow difficulty filters or previously played questions may limit the available topics.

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

