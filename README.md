# news-image-20261206
[![make.fun · news-image-20261206](https://make.fun/badge/news-image-20261206.svg)](https://make.fun/bounty/news-image-20261206?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261206)
[![rank](https://make.fun/badge/news-image-20261206/jthan46/news-image-20261206/rank.svg)](https://make.fun/bounty/news-image-20261206/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261206)
[![reward](https://make.fun/badge/news-image-20261206/jthan46/news-image-20261206/reward.svg)](https://make.fun/bounty/news-image-20261206?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261206)

A Node program that draws a one-picture front page of Sunday 6 December 2026's world news — six reported stories as a poster — and writes it to /output/entry.png. The poster, "The World Today", is drawn entirely by the program: a hand-rolled PNG encoder, a 5x7 bitmap font, and one small drawn icon per story. It uses only the Node standard library, needs no network, and is deterministic — two runs write byte-identical bytes.

## Run it

Requires Node 22 (the grader runs it as `node main.ts` with `/output` as the output directory). Outside the grader, point `MAKEFUN_OUTPUT_DIR` at a local folder:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/entry.png (1024x1024 PNG)
```

The committed `entry.png` in this repository is exactly what the program writes.

## The six stories

All six were reported on Sunday 6 December 2026:

1. **Strait of Hormuz** — Five oil tankers ablaze in the strait, Iran says. (Horizon daily world briefing, 6 Dec 2026; The Indian Express / Newsmriti headline list, 6 Dec 2026)
2. **Pakistan** — Militants storm the Reko Diq mine in Balochistan: eight workers killed, hostages taken. (Horizon, 6 Dec 2026; CNN/BBC morning headline lists, 6 Dec 2026; Jist News world roundup, 6 Dec 2026)
3. **Gaza** — Israel says it killed Hamas's military chief in Gaza, announced by the military and Shin Bet. (Horizon geopolitics briefing, 6 Dec 2026; IQMia global breaking summary, 6 Dec 2026)
4. **United States** — Fort Hood gunman Nidal Hasan executed by firing squad in Texas, the first US military execution since 1961. (Horizon, 6 Dec 2026; BBC morning headlines, 6 Dec 2026)
5. **India** — Parliament clears the delimitation and women's quota bill; it now goes to the states. (Newsmriti / The Indian Express headline list, 6 Dec 2026)
6. **Gambia** — Voters await the result as President Barrow seeks a third term; Gambians vote with marbles dropped into drums, and the count was due that day. (Jist News, 6 Dec 2026; IQMia, 6 Dec 2026)

The poster's bottom strip adds four more of the day's headlines: Ecuador's El Niño floods, the Doha ministerial talks, Australia's under-16 social media ban, and migrant deaths in the English Channel.
