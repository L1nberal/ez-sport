---
phase: 04-live-shared-campus
plan: 02
subsystem: client
tags: [websocket, reconnect, interpolation, offline]
provides:
  - createConnection, askServer, openLine
  - Glide (add, at), one per person
  - createOnline (people, total, channel, onArrive, onChange, onLeave, onNews, tell, here, away), as `shell.online`
  - createOnlineBadge
  - e2e/online.ts with a game server and page host for each test
affects: [04-03, 04-04, 04-05, 04-06]
key-decisions:
  - "Every position carries the time on the clock of whoever moves, and whether they now stand still. It replaces the tick of the server: speeds stay even whatever happens on the way"
  - "Others are drawn 250 ms late instead of 200"
requirements-completed: [ONL-03]
completed: 2026-12-26
status: complete
---

# Phase 4 Plan 02: The Line to the Server

**The game finds the server by itself, counts who is online, and plays on alone when there is none. The others are known and move smoothly, but are not drawn yet: that is 04-03.**

## Verified
- Unit tests: 395 passed (connection with a made-up network and clock, gliding, what is told)
- Runs with 0 to 120 ms of random delay: always even. With 2 % late by 300 ms: at least 95 % of frames within 15 % of the right speed over 40 runs, never backwards
- With a real server: two pages see 2, the walk of one arrives within 3 cm at the other, closing one shows 1; a killed server turns the badge grey and it comes back by itself; coming back to a hidden page shows people where they are now
- Browser tests: 199 passed, 17 skipped, 0 failed, most of them without a server. The first full run had 2 failures: the test page passed `/health` on to a server that was not running, and the browser logged that; fixed in `vite.config.ts` and everything run again
- Runs of 30 seconds: all 6 passed. Median 59.9 fps; slowest frame 33 ms on the campus on the computer, 17 ms at phone size, under 50 ms while the server is lost

## Deviations from Plan
- Positions: 13 bytes instead of 11 a person, see the decision above. The protocol stays 2, nothing was public yet
- Browser tests start their own server and page on free ports instead of 2568 and 4174, so tests that count people cannot disturb each other. `GAME_SERVER` is not needed; `preview.proxy` is empty
- The badge sits under the buttons beside the map
- Going to the hall and back already tells the server (`away`, `here`); 04-04 still has to check it with two players
- The limit of 50 ms a frame while the server is lost is measured alone, with the other runs of 30 seconds: with ten pages at once a frame took 67 ms

## For the Next Plans
- `glide.at(now)` always returns the same object, and has the fields `ChibiMotion` needs (`y` is the height)
- `onChange` hands over a new `Other` with the same `glide`
- With a host that answers 502 or nothing the browser itself writes a network error to its console. The game writes none
- `hello.build` is 'dev' until 04-05
