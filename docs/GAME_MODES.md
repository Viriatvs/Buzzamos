# Buzz’a-mos game modes

When you create a room, choose a preset to open the waiting room or select **Custom** to edit the rounds in Game settings.

- **Casual** starts with Point Builder and Fastest Finger.
- **Classic** draws four different random modes and inserts Pass the Bomb or Point Stealer in round four. Neither appears in the random draw. Two-player rooms automatically replace Majority Rules and The Impostor, preferring modes outside the lineup.
- **Pictor'a'ma** runs Picture Points, Pixel Reveal, Picture Countdown, Zoom Out, Picture Streak and Visual Snap.

The presets use eight questions for Hitman and five for other rounds (five cycles for Pass the Bomb) and finish with Time Bank.

Random draws always use distinct modes. To repeat a mode, select it manually in Custom.

### Play solo on one device

Choose **Play solo** on the home screen. **Random** picks one category for all five games. You can also choose any category with at least 25 distinct text questions.

Play Point Builder, Fastest Finger, Countdown, Look Before You Leap and Streak Hunter in order. Each game has five questions with a 12-second answer window by default. Tap or click an answer or press A–D or 1–4. Each button becomes active when its answer appears. After game five you see your score and correct answer count. Play again starts a fresh draw.

### Debug on localhost

Choose **Debug** beside **Admin**, then **Start game**. Play against the computer on one screen. Click a choice or use A–D or 1–4. Press A or 1 to buzz. Click a player to select a target. The computer picks a legal option at random after a short delay.

Debug draws mixed questions and advances automatically through all 20 modes and Time Bank, two questions each. **Continue** skips an introduction. Pass the Bomb gives each player one turn. A guest computer joins for Majority Rules and The Impostor. In Time Bank the player with the most time left wins. Debug games stay in memory and do not enter match history.

### One player in a shared room

Join with one phone and tap Ready. The host can start immediately. The solo preview replaces Pass the Bomb, Ask a Friend, Hitman, Point Stealer, Majority Rules and The Impostor with unused solo modes. Each replacement keeps the question count and any custom timer override. Otherwise it uses its own default timer. It mixes categories and difficulties. If all 14 solo modes are in use, the game skips excess multiplayer slots. Manually repeated solo rounds stay in the lineup.

More players can join before the start to restore the multiplayer lineup. Solo play uses individual scoring and Time Bank continues until the clock runs out.

Choose **Game settings → Mode** for each round. The default pair is Point Builder and Fastest Finger. Choose Add round for up to 17 regular rounds. The final always follows the last regular round. Majority Rules and The Impostor require at least three players. Teams cannot target their teammates in Hitman or Point Stealer. Pass the Bomb follows avatar order even across teammates.

| English | Português | Quick rules |
|---|---|---|
| Point Builder | Soma Pontos | Match the color. Each correct answer earns 1,000 points. |
| Fastest Finger | Dedo Veloz | Answer quickly for 200 to 1,000 points. |
| Snap | À Vista | Tap red once when the correct tile appears. Your button locks and shows your choice privately. A miss costs 250 points. |
| Pass the Bomb | Passa a Bomba | Only the holder answers. A correct answer passes the bomb. The holder loses up to 500 points when it explodes. |
| Ask a Friend | Pede Ajuda | Pick a friend on your phone. Only they answer. Both earn 500 if correct. |
| Hitman | Escudos | Each correct answer earns 100 points. The fastest correct player throws a pie at a rival. Each pie costs one shield. Lose both shields and you’re out until the next round. |
| Point Stealer | Rouba Pontos | Available from round 4. Buzz red on the right tile. Only the first player to answer correctly steals up to 200 points from a rival. |
| Look Before You Leap | Olha Antes de Saltar | All four answers are visible from the start. The question appears a little at a time. Answer correctly sooner to earn more points. |
| High Stakes | Grandes Apostas | Stake up to half your score before the question. Win 1,000 plus your stake or lose the stake. |
| Majority Rules | Maioria | Vote for the option you expect to win. Every joint favourite pays 500. |
| Double or Nothing | Dobro ou Nada | Risk your last gain or play safe. A correct answer pays 1,000 plus the risk. A miss loses the risk. |
| Countdown | Contagem Decrescente | The prize starts at 600 points and drops by 60 each second. Answer correctly before it reaches zero! |
| The Impostor | O Impostor | Answer your secret prompt A or B. Discuss, then vote for the odd player. Find them for 500. Escape for 1,000. |
| Streak Hunter | Em Série | Consecutive hits multiply speed points up to ×2. A mistake or timeout breaks the streak. |
| Pixel Reveal | Pixel a Pixel | The picture sharpens in eight steps. Tap the matching color for 200 to 1,000 speed points. |
| Picture Points | Pontos Visuais | Only the first player to identify the picture correctly earns 1,000 points. |
| Picture Countdown | Contagem Visual | Identify a full picture as the prize drops in steps from 1,000 to 200. |
| Picture Streak | Imagens em Série | Identify pictures consecutively to multiply speed points up to ×2. |
| Zoom Out | Zoom Inverso | The view widens from a close-up. Tap the matching color for 200 to 1,000 speed points. |
| Visual Snap | Imagem à Vista | Watch the pictures and tap red once when the target appears. Speed scoring starts when the target appears. A wrong buzz costs up to 250 points. |

Choose **Game modes** in the lobby to switch to **Pictor'a'ma** or use **Game settings** to add individual picture rounds. All six picture modes share 120 targets across six categories. Other pictures from the same category may reappear as incorrect choices.

### Timing and scoring

On the host computer, [Game config](http://localhost:3000/game_config) sets the defaults for each game. A question normally appears alone for 2.2 seconds. Then players have up to 12 seconds to answer. The correct answer stays visible for 4.5 seconds, or 1.8 seconds between questions in Pass the Bomb.

Set **Time between options** to zero for the usual behavior. Look Before You Leap uses equal quarters. Snap, Visual Snap and Point Stealer rotate random choices every 0.9 seconds by default. All three allow at least 30 seconds. Other games show all choices together. A positive interval reveals the next option after that many seconds, leaving the last one visible until the question closes. Rotating choices need at least six slots. Other games allow intervals up to a quarter of the answer time. Shorter Custom rounds reduce it automatically.

The first legal input wins each player's lock. The server uses receipt time and resolves expirations first. Missing answers give no points. Deductions cannot push a balance below zero. Team totals are sums of individual balances. The display's pause control freezes even the hidden bomb fuse. The display has no advance button during normal play.

- Speed scores fall linearly from 1,000 to 200 over the answer window. Countdown starts at 600 and loses 60 points per full second, reaching zero after ten seconds. Picture Countdown keeps its five equal time bands. Streak Hunter multiplies successive speed scores by 1, 1.25, 1.5, 1.75 and then 2. A wrong or missing answer resets the multiplier.
- Snap, Visual Snap and Point Stealer randomly draw from the question’s four choices without consecutive repeats. The correct choice appears at least three times. Snap and Visual Snap keep buzzes hidden until everyone has answered or time expires, whichever comes first. Point Stealer locks each phone on its first buzz and stops immediately on the first correct answer or when everyone has missed. Only red is live. Speed is measured from the start of the correct slot. In Point Stealer the first correct player takes 200 points from the target in place of speed points. If the target has fewer than 200 points, the winner takes the remaining balance. All other buzzes earn zero points. In Look Before You Leap, all four answers are visible in full during reading time. The question starts at 20% and advances to 40%, 60%, 80% and 100%. All colors unlock when the answer timer starts.
- High Stakes maps A, B, C and D to 0%, 10%, 25% and 50% of the current balance, rounded down. Double or Nothing maps A to Safe and B to Risk. Risk uses the previous positive gain in this round up to the available balance, starting at zero. The server locks stakes for eight seconds or until everyone chooses. No selection means safe. The stake is settled once at reveal. A correct answer adds 1,000 plus the stake, a miss deducts it.
- Ask a Friend rotates the nominator. Teammates can help. The selected player answers for both. In Hitman everyone starts with two shields. Each correct answer earns 100 points. The fastest correct player throws a pie that removes one shield. Set the question cap from 8 to 20. The round ends early if only one player or team remains. Zero shields means spectating until the next round. At the question cap the survivor title goes by shields, correct count and cumulative correct response time in that round. Teams aggregate those values. An exact tie shares the title. No extra points are awarded.
- Attack and friend selections last up to eight seconds. On timeout an eligible player is chosen automatically, preferring connected players. Each controller can switch to static targets. Tap an avatar to choose it.
- Pass the Bomb counts cycles. The first holder is picked at random. Look for the lit bomb by the player's avatar on the TV and in the top right of their phone. A hidden fuse (configurable from Game config, 20–60 seconds by default) ticks across passes, previews and reveals. Questions have no time limit by default. Only the holder answers. A miss or a question timeout brings another question to the same player. A correct answer passes the bomb in avatar order, skipping disconnected players when possible. Nobody gains points. When the bomb explodes, the holder loses up to 500 points and the next cycle gives the next player a fresh bomb. Play a scoring round first so players have points to lose. Use mixed categories, as a cycle can use many questions. A shortage stops the game without repeating content.
- Majority Rules and The Impostor share 20 bilingual sets from [the social prompt pack](../server/ballots.ts). These rounds ignore topic and difficulty. Each set can be used once per room across the two modes. A tied majority pays all top voters 500 each. Empty ballots pay nothing.
- In The Impostor each player sees only their assigned prompt letter. After voting on the prompts, discuss the results and select a suspect within 14 seconds. Everyone except yourself is eligible, even teammates. Every correct accusation earns 500. Only a unique plurality catches the impostor. Ties and abstentions can let the impostor escape for 1,000 if they answered their prompt. The prompts themselves award no points.

### Time Bank

The team scores freeze. Each person gets one second per 100 points with no bonus time. A correct answer stops that clock for the question. Wrong answers lock, subtract ten seconds and leave the clock running until closure. Clocks run at 125% speed by default, adjustable in Game config. They stop during transitions. Last survivor wins. Simultaneous eliminations compare regular score, correct answers, cumulative correct response time and a stored random order. The final draws from remaining ordinary questions. Replay keeps the room's used questions.
