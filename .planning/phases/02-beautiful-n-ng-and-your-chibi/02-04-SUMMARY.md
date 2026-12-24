---
phase: 02-beautiful-n-ng-and-your-chibi
plan: 04
subsystem: client-world
tags: [traffic, boats, props, licences, credits, menu]
provides:
  - ASSETS, AssetRecord, loadModel, tools/assets/build.mjs
  - VEHICLES, BOATS, trafficPosition, buildTraffic, buildProps
  - createDialog, createCreditsPanel, createMenuButton
affects: [02-05, 02-06, 02-07]
tech-stack:
  added: []
  patterns: [models are recorded in ASSETS or they do not load, simple shapes drive until real models arrive, one BatchedMesh per finish for all vehicles]
key-files:
  created: [tools/assets/build.mjs, packages/client/src/assets/manifest.ts, packages/client/src/assets/models.ts, packages/client/src/world/trafficPlan.ts, packages/client/src/world/traffic.ts, packages/client/src/world/props.ts, packages/client/src/ui/dialog.ts, packages/client/src/ui/creditsPanel.ts, packages/client/src/ui/menuButton.ts, e2e/credits.spec.ts, e2e/traffic.spec.ts]
  modified: [packages/client/src/world/buildCampus.ts, packages/client/src/ui/infoPanel.ts, packages/client/src/game.ts]
key-decisions:
  - "Owner approved two downloads on 2026-12-24: Kenney Car Kit 3.1 and Watercraft Kit 2.1, both CC0"
  - "Own small converter instead of @gltf-transform/cli, so no new dependency"
requirements-completed: [FND-03, WLD-02]
completed: 2026-12-24
status: complete
---

# Phase 2 Plan 04: Traffic, Boats, Props and Credits Summary

**Ten cars and eight motorbikes drive on both streets, four boats including a dragon boat with lanterns cross Sông Hàn, and a menu opens credits for everything others made.**

## Task Commits
1. **Models, traffic, props, menu and credits** - `02071c5`
2. **Unit and browser tests** - `3c212c3`

## Verified
- 154 unit tests and 82 browser tests pass (10 skipped by design), with typecheck and build
- Seven models, 345 KB together (limit 1 MB), all from our own address
- Heaviest view (the start): 221 calls and 1201k triangles on desktop (limit 350 and 1.6M), 180 and 836k on phones (limit 200 and 900k). Traffic, boats and props add about 8 calls (limit 30)
- 30 s of running: 59.9 fps median at both sizes, slowest 33 ms (headless Chromium on the development Mac, not a real phone)
- With models blocked or damaged the campus opens and simple vehicles drive
- Nobody in a lane comes closer than 6 m during ten minutes, and positions depend only on time
- Pictures viewed in all moods on both presets; sheet in `progress/02-04-traffic.png`

## Problems Found and Fixed
- Tab pressed right after opening the menu skipped its entry.
- The graphics recovery test compared two moments; it now sets the same moment and so covers vehicles too.

## Deviations from Plan
- Boat lanes are at z -62 and -72.5, on the near side of the bridge, so boats never meet its piers and are seen from the campus.
- Traffic positions live in `trafficPlan.ts`, apart from the drawing.
- City Kit Roads was not downloaded; props are made in code.
- The Car Kit was 4.6 MB instead of 3.4, because Kenney had published version 3.1.
- To make room on phones: simpler trees there, slimmer skyline boxes, and no shadow from the planted border.

## Known Limits
- Phones have 64k triangles and 20 calls left at the start view for the new chibi.
- WLD-03 stays open until the side-by-side comparison in 02-07.

## Next Plan Readiness
02-05 can start.
