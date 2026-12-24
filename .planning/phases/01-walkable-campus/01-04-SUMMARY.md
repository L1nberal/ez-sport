---
phase: 01-walkable-campus
plan: 04
subsystem: client-ui
tags: [hud, minimap, labels, click-to-run, vietnamese, accessibility]
provides:
  - createHud, createMinimap, createWorldLabels, createZonePrompt, createInfoPanel, createToast, createLoadingScreen
  - mapToWorld, worldToMap, zoneAt, createRunMarker
affects: [01-05, phase-2, phase-3]
tech-stack:
  added: []
  patterns: [text only from vi.ts and textContent, icons drawn with code, native dialog, transform and opacity animations]
key-files:
  created: [packages/client/src/ui/, packages/client/src/world/runMarker.ts, e2e/interaction.spec.ts]
  modified: [packages/client/src/game.ts, packages/client/src/i18n/vi.ts, packages/client/src/styles.css, packages/client/src/input/keyboardMouse.ts]
key-decisions:
  - "Panels use the browser's own dialog element for focus and Escape"
  - "Pressing the map with the keyboard runs to the plaza entrance, because no point is chosen"
completed: 2026-12-24
status: complete
---

# Phase 1 Plan 04: Vietnamese Interface Summary

**Players can find their way with a live map and labels, run there with one tap, and see what each building is for, all in Vietnamese.**

## Task Commits
1. **Interface (all three tasks)** - `e2ddf7a`
2. **Browser tests** - `037b3ed`

## Verified
- 119 unit tests and 32 browser tests pass, with typecheck and build
- Map taps arrive within 1 m at three camera angles; every label leads to its zone with the right status
- A movement key during a run gives control back at once
- Any visible text or aria-label that is not in vi.ts fails the tests
- 30 s of running with the interface: 59.9 fps median at desktop and phone size, slowest frame 33.4 ms (headless Chromium on the development Mac, not a real phone)
- Pictures at 1440x900 and 844x390 viewed; saved in `progress/`

## Problems Found and Fixed
- A key pressed while a panel faded out was ignored; control now returns as soon as closing starts.
- Labels covered the stall signs; they now float over the rings and above the arena signs.
- Labels could be pushed off the bottom of the screen or behind the key hints.

## Deviations from Plan
- Extra files: `mapView.ts` and `zoneAt.ts` (pure and tested), `icons.ts`, `dom.ts`, `runMarker.ts`.
- Added key hints from the parity list. They go away after 4 s of running and never show on touch screens.
- The player's own zone hides its label, since the prompt says the same.

## Not Tested
- "Không tới được chỗ này" was viewed on screen with sample text; no browser test makes a run get stuck. The stuck detection itself has unit tests.

## Next Plan Readiness
01-05 can start: touch joystick and jump button, recovery, and the check on a real phone, which needs the user.
Without a joystick, a touch screen can only move by tapping the map or labels.
