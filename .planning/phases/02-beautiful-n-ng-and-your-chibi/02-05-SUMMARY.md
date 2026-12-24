---
phase: 02-beautiful-n-ng-and-your-chibi
plan: 05
subsystem: client-world
tags: [chibi, skinning, faces, name-tags, nickname]
provides:
  - Look, HAIR_STYLES, EXPRESSIONS, SHIRT_COLORS, HAIR_COLORS, parseLook, randomLook
  - cleanNickname, nicknameLength, NICKNAME_MIN, NICKNAME_MAX, randomNickname
  - createChibi (setLook, top, blinking), pose, createMotion, drawFace, createNameTag
  - hud.show(nickname, look); __game look, setLook, nickname, setNickname, blinking, tags, memory
affects: [02-06, 02-07]
tech-stack:
  added: []
  patterns: [looks are names from fixed lists and colours live in chibi/colors.ts, movement runs in fixed 240 Hz steps, bodies and faces are shared by look and freed with their last user]
key-files:
  created: [packages/shared/src/profile/look.ts, packages/shared/src/profile/nickname.ts, packages/client/src/world/chibi/, packages/client/src/world/nameTag.ts, e2e/avatar.spec.ts]
  modified: [packages/client/src/world/buildCampus.ts, packages/client/src/ui/hud.ts, packages/client/src/game.ts]
key-decisions:
  - "Fifteen bones: ankles keep feet flat, and a hair bone lets hair and hats lag behind"
  - "Tag distance is measured from the player, because the camera stands 13.5 m behind"
requirements-completed: [AVT-01]
completed: 2026-12-24
status: complete
---

# Phase 2 Plan 05: The New Chibi Summary

**Every character is one smooth model with bones: six hair and hat styles, five faces, eight shirts, blinking eyes, bending knees and elbows, swinging hair, and a name tag above the head.**

## Task Commits
1. **Looks, nicknames, chibi and name tags** - `4c80aa5`
2. **Unit and browser tests** - `2e08c31`

## Verified
- 168 unit tests and 96 browser tests pass (10 skipped by design), with typecheck and build
- 11.6k to 13.5k triangles per character (limit 14k), three meshes each
- Start view: 207 calls and 1216k triangles on desktop (limit 350 and 1.6M), 166 and 853k on phones (limit 200 and 900k)
- 30 s of running: 59.9 fps median at both sizes, slowest 33 ms (headless Chromium on the development Mac, not a real phone)
- 1000 look changes leave memory flat
- Close-ups of every style and face from the front, side and back, and of run and jump, in `progress/02-05-chibi.png`

## Problems Found and Fixed
- Knees snapped on take-off and landing; a test now limits every joint to 0.35 rad per frame.
- A random name could be longer than 16 characters.
- Pale marks stayed above sleepy eyes.

## Deviations from Plan
- The crouch before a jump happens in its first moments, so that jumping still answers at once.
- The memory test allows two new geometries or textures: something in the city is drawn for the first time during it, also when no look changes.
- The status card shows the nickname instead of "Khách".

## Known Limits
- Players get a random look and name at every visit. Choosing and saving come in 02-06, so AVT-02 to AVT-05 stay open.
- Phones have 47k triangles and 34 calls left at the start view.

## Next Plan Readiness
02-06 can start.
