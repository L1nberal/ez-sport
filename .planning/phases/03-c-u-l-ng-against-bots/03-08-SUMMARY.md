---
phase: 03-c-u-l-ng-against-bots
plan: 08
subsystem: client-hall
tags: [effects, polish, performance, owner-check]
provides:
  - createEffects, isGamePoint, Hall.setTension, Chibi.bow
  - hall.spec.ts with budgets and 30 s of doubles
affects: [phase-4, phase-5]
tech-stack:
  added: []
  patterns: [effects are made once and pooled]
key-decisions:
  - "At game point the air of the room gets darker and the light on the court brighter; no lights are added"
requirements-completed: []
completed: 
status: waiting-for-owner
---

# Phase 3 Plan 08: Effects, Polish and the Owner Plays

**Hits spark, points rain paper, losers hang their heads, and the hall runs at 60 fps. The owner likes how it plays; some questions and the phone are open.**

## Verified
- Browser tests: 185 passed, 17 skipped, 0 failed. Of the four 30 s tests the one for doubles at phone size failed at first, on memory and not on smoothness; its limit was wrong (see Deviations) and it passes now. Unit tests, typecheck and build pass
- Most of the hall in play, budgets 200 calls / 800k triangles on the computer, 110 / 350k on phones and 80 / 200k at the lowest detail:

| | Singles, detail 0 | Doubles, detail 0 | Doubles, detail 4 |
|---|---|---|---|
| Computer | 62 / 95k | 79 / 153k | 78 / 146k |
| Phone size | 48 / 95k | 67 / 153k | 61 / 145k |

- 30 s of doubles between bots, at both sizes: median 59.9 fps, slowest frame 17 ms. Textures grow from 70 to about 75 during the first four points, then stay there for eleven more; geometries do not grow. These are numbers of the development Mac, not of a phone
- Bots measured again after all changes, singles and doubles: levels keep their order and all targets
- Pictures: 03-VISUAL-CHECK.md

## Deviations from Plan
- Smoothness was measured for 30 s, not 60
- The effects are compiled together with the hall, not while the lobby is open
- Whole matches in the tests are played partly in fast motion. Keyboard and touch buttons are tested in rallies, but no whole match was played in real time with them
- The memory test allowed 2 more textures. Every face loads an open and a closed picture when first seen, so it now allows 8, and plays 12 more points so that a real leak would exceed that
- One unit test that plays whole matches got 30 s instead of 5 s: it ran out of time when the machine was busy

## Added Afterwards: Sound (C-13, asked for by the owner on 2026-12-25)
- 27 sounds and 6 backgrounds made in code (`client/src/audio/synth.ts`) by a worker when the game starts; no downloads, no packages
- Hall: strings for clear, drop, smash and serve, swing, net, floor, shoes, points, games, applause, echo; the crowd gets quieter at game point. Heard from where the player stands
- Campus: steps, jumps, buttons, snacks, fountain, river, the dragon's fire, birds by day and crickets by night
- Volume and switch in the menu and in the break of a match, kept in the save (`volume`, `muted`). A hidden tab is silent
- Measured at the output, computer and phone size: highest peak 0.57 of 1 in a match, so nothing is cut off
- Starting the sound at the first press cost one frame of 117 to 150 ms; it happens behind the loading screen now, and 30 s of running are back at 33 ms for the slowest frame
- The whole browser suite passed (191, 17 skipped) before that last change; afterwards the tests for sound, hall, match, breaks, recovery and credits and the 30 s run on the campus were repeated
- Measuring found that the echo and all backgrounds did not start, because the echo needs the sample rate of the device; fixed, and `e2e/sound.spec.ts` checks it now

## Known Limits
- The owner played on the computer: "chơi tốt", and "Vừa rồi" after people were made smaller and rackets larger. Not answered yet: levels, partner, length of a match. BOT-01 waits for that, CTL-03 for a real phone
- Equal players need about 14 to 20 minutes for a match
- Nobody has listened to the sounds yet: they were measured, not heard. The owner decides whether they please
