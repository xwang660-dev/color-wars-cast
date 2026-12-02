# Color Wars Cast: economics

## 1. What one viewer costs

Where the numbers come from: Langfuse project `color-wars-cast`, session (broadcast) ids `e862729c-7bf9-4555-b446-a666627f240d` (Fenrir) and `81eb276b-6cc6-4032-ad0f-3af3b39db717` (Orus).
Game: `r01-s01` (red `Bot 4` vs blue `Bot 1`). Voice: `Fenrir`. Persona: `Blitz`.

| Number | Value | Where I found it |
| --- | --- | --- |
| Lines in the broadcast | 19 | Langfuse: generations in the trace |
| Cost per line (average) | $0.00993 | Langfuse: trace cost / lines ($0.188623 / 19) |
| Cost per game (one 2-minute broadcast) | $0.1886 | Langfuse: the session's total cost ($0.188623) |
| Latency (update to first audio, average) | 975 ms | Langfuse: the generations' `latencyMs` metadata, averaged over 19 lines |
| Audio seconds per game | 150.4 s | Langfuse metadata `audioSeconds`, summed over 19 lines |
| Cost per viewer-hour | $4.24 | Cost per game x (60 / game minutes) = $0.188623 x (60 / 2.67). The broadcast lasted 2 m 40 s (160 s) in Langfuse Sessions |

Which part costs the most: text in, audio in, text out (thinking) or audio out?
Input is by far the largest part: 131,579 input tokens against 9,628 output tokens in the Fenrir broadcast. Each line re-sends the conversation so far, so the cost of a line grows during the game: $0.0059 on the first line and $0.0155 on the last Orus line. I did not split the cost between text and audio.

## 2. Two voices or two personas

I compared: two voices, Fenrir and Orus, with the same persona (Blitz), on the same game (`r01-s01`, Bot 4 vs Bot 1).

| | Option A: Fenrir | Option B: Orus |
| --- | --- | --- |
| Cost per game | $0.1886 | $0.2159 |
| Cost per line | $0.00993 | $0.00939 |
| Audio seconds per game | 150.4 | 144.5 |
| Latency (average) | 975 ms | 958 ms |
| Which sounded better, and why | Better fit for Blitz: Gemini describes Fenrir as the "excitable" voice, which suits a persona that shouts on big moments. | Firmer and steadier: Gemini describes Orus as "firm", which suits the calm, low and tense lines better than the shouting. |

Which is cheaper? Which is better? Is the better one worth its cost?
Fenrir is cheaper per game ($0.1886 against $0.2159, about 13% less), even though Orus is slightly cheaper per line ($0.00939 against $0.00993). Orus said 23 lines and Fenrir said 19, and the number of lines is what pushed the Orus game cost up. The latency is almost the same (975 ms against 958 ms). I choose Fenrir: it fits an aggressive, shouting persona like Blitz, and it was also cheaper per game, so the better fit costs less here and there is no extra cost to justify.

## 3. My price

Model (pick one): per viewer / sponsor read / subscription.
Per viewer: pay per game.

| | Value |
| --- | --- |
| Price | $0.99 per game |
| Cost to serve that unit | $0.1886 |
| Gross margin = (price - cost) / price | 80.9% |

How I worked out the cost of one unit:
One game is one broadcast. The Fenrir broadcast of `r01-s01` cost $0.188623 in Langfuse, so one unit costs $0.1886. Gross margin = ($0.99 - $0.1886) / $0.99 = 80.9%.

Why a customer would pay this price:
Watch any game with a live voice commentator for $0.99, less than a coffee, and pay only for the games you watch. No subscription, no ads.

## 4. One residual risk

The cost of a line grows during a game, because every line re-sends the conversation so far: from $0.0059 on line 1 to $0.0155 on the last lines. I measured one game of 1,160 turns, one run per voice. A much longer game, or a viewer who pauses and replays, would cost more per line, and the 80.9% margin could fall a lot. I would cap the length of the broadcast or restart the live session every few minutes, and I would re-measure on the longest games before I fixed the price.

## 5. Reflection

The captions helped me follow the game more than the voice alone, because Blitz says the scores and swing sizes quickly, and the captions let me read those numbers while the board kept moving.
