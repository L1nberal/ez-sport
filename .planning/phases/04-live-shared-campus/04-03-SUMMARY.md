---
phase: 04-live-shared-campus
plan: 03
subsystem: client
tags: [crowd, avatars, name-tags, minimap]
provides:
  - createCrowd (group, dots, drawn, update, setLimit, setPlain, clear)
  - Chibi.dispose, setCasting, options `patch` and `plain`
  - spawnAt
  - NameTag.box and yield, riseOver
  - Detail.people
  - e2e/online.ts `world.bot`, players without a page
affects: [04-04, 04-06, phase-5]
key-decisions:
  - "Characters of people who left are used again for the next person; only the nearest quarter gets all triangles and the nearest third a real shadow"
  - "Names move up to make room instead of lying on each other"
requirements-completed: [ONL-01, AVT-06]
completed: 2026-12-26
status: complete
---

# Phase 4 Plan 03: Other People

**Players see each other in the campus, with their own look and name, running, jumping and turning, and as dots on the map.**

## Verified
- Unit tests: 400 passed. Browser tests: 209 passed, 17 skipped, 0 failed; runs of 30 seconds: 8 passed
- Two pages: seen within 0.3 m after a run, with name and look, and in the air during a jump; a change in the studio arrives within 1.5 s (the limit of the test)
- 40 people, 20 of them arriving in turn: 59.9 fps median, slowest frame 16.8 ms at both sizes, on the Mac
- Draw calls with 40 people at phone size: 41 more (limit 60). No new shader when somebody arrives, no memory left after 120 people came and went
- Pictures looked at: 04-VISUAL-CHECK.md

## Deviations from Plan
- Nobody stops blinking in the distance: it costs nothing to leave it on. The limbs move at half rate beyond 30 m as planned
- Added: names that make room, others who step aside for the studio
- Going to the hall removes a person from the campus of others already now (04-02), and `sameLook.spec.ts` checks it. 04-04 still has to check coming back

## For the Next Plans
- Triangles at phone size rise from about 850k to about 1020k with 40 people. The plan limits only draw calls; a real phone has to show whether that is fine (04-06 and the postponed phone check)
- A look is built when somebody arrives, at most one a frame: about 3 ms simple and 10 ms full on the Mac
