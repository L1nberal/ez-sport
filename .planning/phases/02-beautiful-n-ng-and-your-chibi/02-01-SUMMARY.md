---
phase: 02-beautiful-n-ng-and-your-chibi
plan: 01
subsystem: client-world
tags: [lighting, sky, time-of-day, lamps]
provides:
  - MOODS, blendMood, MOOD_IDS, MoodId, nextMood
  - Daylight.setMood, setLampLevel, lampLevel, ambientLight, the 'lamp' finish
  - createMoodButton, buildLamps, CAMPUS.lamps
affects: [02-02, 02-03, 02-04, 02-06]
tech-stack:
  added: []
  patterns: [one shared material per finish follows the mood, reflections prepared for all moods while loading]
key-files:
  created: [packages/client/src/world/mood.ts, packages/client/src/world/lamps.ts, packages/client/src/ui/moodButton.ts, packages/shared/src/campus/mood.ts, e2e/mood.spec.ts]
  modified: [packages/client/src/world/sky.ts, packages/client/src/world/stage.ts, packages/client/src/engine/followCamera.ts, packages/shared/src/campus/layout.ts]
key-decisions:
  - "Sun and moon stand low in the north, so players see them over the river"
  - "Light on the ground is a drawn pool that multiplies the colours below; no real lamps, which phones could not afford"
completed: 2026-12-24
status: complete
---

# Phase 2 Plan 01: Day, Sunset and Night Summary

**One button fades the campus between a sunny day, a pink sunset and a moonlit night with warm windows, lanterns and string lights.**

## Task Commits
1. **Moods, sky, lights and button (all three tasks)** - `74a80fe`
2. **Browser tests** - `37ab6c8`

## Verified
- 140 unit tests and 58 browser tests pass, with typecheck and build
- Every mood change measured on its own: slowest frame 17 ms at desktop and phone size
- 30 s of running through all moods: 59.9 fps median at both sizes, slowest 33.4 ms (headless Chromium on the development Mac, not a real phone)
- Phone preset: up to 133 draw calls and 742k triangles in the last view measured (budget 200 and 900k)
- Night returns as night after lost graphics
- Pictures viewed on both presets in all moods; sheet in `progress/02-01-moods.png`

## Problems Found and Fixed
- On phones the light pools were far too strong and turned green and pink, because phones draw straight to the screen.
- The camera could not tilt up far enough to see the sun, the moon or the coming towers. It can now look up from near the ground.
- Night windows were first white, then dull; two lamps covered the stall signs from the starting view.

## Deviations from Plan
- Added 12 garden lamps with string lights, solid like trees, because the paths had no light at night.
- The moon stands in the north-east at 21 degrees, not in the south-west at 45, where the camera could never see it.
- MoodId and nextMood live in shared. Lamp halos were added for screens without bloom.

## Known Limits
- From the north gate the view is still an empty lawn; the river and streets are 02-02.
- The camera can end up behind a gate column or a lamp post.
- The chosen mood is not saved yet; that is 02-06.

## Next Plan Readiness
02-02 can start after a phone measurement or the owner's OK to go on without one.
