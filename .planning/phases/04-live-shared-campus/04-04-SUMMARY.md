---
phase: 04-live-shared-campus
plan: 04
subsystem: client
tags: [channels, hall, nickname, name-filter]
provides:
  - createChannelPanel, the badge as a button
  - Online.channels, size, go, onFull, onRenamed
  - `size` in the message `online`; server setting CHANNEL_SIZE
  - e2e/online.ts option `channelSize`
affects: [04-05, 04-06, 04-07]
key-decisions:
  - "The server tells how many people a channel holds, so the page never guesses"
  - "Only channels that exist can be chosen; the server opens a new one when all are full"
requirements-completed: [ONL-02, ONL-03, ONL-09]
completed: 2026-12-26
status: complete
---

# Phase 4 Plan 04: Channels, the Hall and Names

**Friends meet in the same channel, nobody is in two places, and names are friendly.**

## Verified
- Unit tests: 402 passed. Browser tests: 232 passed, 18 skipped, 0 failed; runs of 30 seconds: 8 passed, median 59.9 fps
- An earlier full run had one failure, the slow way to the hall below; everything was run again after the fix
- Pictures looked at: 04-VISUAL-CHECK.md

## Found and Fixed
- On an overloaded computer the hall often did not open: the graphics card did not say that the shaders were ready, for more than 14 s, and after 20 s the game gave up. This was so before this plan. It now waits 3 s at most and draws, behind the curtain. With six browsers of two pages each at once the way took 11 to 15 s; "to the hall and back" passed 12 of 12 times there, 4 of 12 before
- A hall that finished loading after the game had given up (20 s) could still take the player out of the campus of others, or be drawn over it. By reading; not reproduced in a test
- After a failed way back from the hall others could have seen the player in the campus. By reading; not reproduced in a test
- Somebody who arrived while the player was on the way to the hall was kept in the list
- `guest.spec.ts` counted the models of the city as well, which load after one can walk. It now counts until the game is ready, as 02-RESEARCH.md says; the limit is still 1.5 MB. Ready with about 1.42 to 1.44 MB uncompressed

## Deviations from Plan
- After a change the panel closes with a message, so that the new people are seen
- `away` and `here` themselves were built in 04-02; this plan adds the checks and the fixes above

## For the Next Plans
- After a crash of the server the numbers of the channels start again, so people from the second channel may land in the first
- Little is left of the 1.5 MB for the first visit without compression; hosting has to compress (04-06, 04-07)
