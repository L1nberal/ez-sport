---
phase: 02-beautiful-n-ng-and-your-chibi
plan: 06
subsystem: client-profile
tags: [studio, nickname, saving, transfer-code, welcome]
provides:
  - Save, newSave, parseSave, SAVE_VERSION, isNewerSave, encodeSave, decodeSave
  - openStore (save, kept, update, onChange)
  - createStudio, createNicknameField, createWelcomeCard, createSaveCode, StudioView
  - __game save, setCoins
affects: [02-07, phase-3-coins, phase-4-accounts]
tech-stack:
  added: []
  patterns: [everything the player owns goes through store.update and comes back through store.onChange, lists of looks only ever grow at the end because codes store positions]
key-files:
  created: [packages/shared/src/profile/save.ts, packages/shared/src/profile/code.ts, packages/client/src/profile/store.ts, packages/client/src/engine/studioView.ts, packages/client/src/ui/studio.ts, packages/client/src/ui/nicknameField.ts, packages/client/src/ui/portrait.ts, packages/client/src/ui/welcomeCard.ts, packages/client/src/ui/saveCode.ts, e2e/typing.spec.ts, e2e/studio.spec.ts, e2e/guest.spec.ts]
  modified: [packages/client/src/game.ts, packages/client/src/ui/hud.ts, packages/client/src/ui/menuButton.ts, packages/client/src/engine/viewport.ts]
key-decisions:
  - "The character turns to the camera instead of the camera circling it, so the view hardly swings"
  - "The nickname field is never changed while the player types in it"
requirements-completed: [AVT-02, AVT-03, AVT-04, AVT-05, CTL-04, GST-01, GST-02, GST-03]
completed: 2026-12-24
status: complete
---

# Phase 2 Plan 06: Character Studio and Saving Summary

**Players choose hair, hair colour, face, shirt and nickname beside their real character. Everything is kept in the browser, and a short code carries it to another one.**

## Task Commits
1. **Saving, code, studio, welcome card and code panel** - `46da868`
2. **Unit and browser tests** - `d0f375c`

## Verified
- 189 unit tests pass, with typecheck and build
- Browser tests: 132 passed, 14 skipped by design; the 30-second running test passed separately at both sizes (59.9 fps median, slowest 33 ms)
- First metre walked about 6 s after opening, with 1.4 MB loaded, at 1.6 Mbit/s, 150 ms delay and a 4x slower processor (limits 30 s and 1.5 MB)
- Typing by composition and by UniKey-style replacing (Telex and VNI) moves nothing and opens nothing
- Pictures: `progress/02-06-studio.png`, `progress/02-06-phone.png`
- All of this ran in headless Chromium on the development Mac: no real phone, Safari, or real Vietnamese keyboard yet

## Deviations from Plan
- `Save` also has `reminded`, so the advice to keep the code appears only once.
- Nicknames are limited to 64 bytes as well as 16 characters, which keeps codes within 160 characters.
- The camera work is in its own file, `engine/studioView.ts`, not in `followCamera.ts`; `keyboardMouse.ts` did not need changes.
- The greeting hides while the prompt of a place is shown.

## Known Limits
- The preview server sends files uncompressed, so 1.4 MB is close to the 1.5 MB limit. Real hosting should compress them.
- Coins can be edited by the owner of the browser. They are only decoration until a server owns them (Phase 4).

## Next Plan Readiness
02-07 can start. Its phone check should include typing a nickname with a real Vietnamese keyboard on iPhone and Android.
