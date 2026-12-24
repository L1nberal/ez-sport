---
phase: 01-walkable-campus
plan: 01
subsystem: foundation
tags: [workspaces, vite, typescript, three, vitest, playwright]
provides:
  - npm workspaces @racket/shared, @racket/client and @racket/server
  - Commands dev, dev:lan, build, start, typecheck, test, test:e2e
  - Prototype reference pictures and parity list
affects: [01-02, 01-03, 01-04, 01-05, phase-2]
tech-stack:
  added: [three 0.187.0, vite 8.3.8, typescript 7.0.2, vitest 5.1.0, "@playwright/test 1.65.1", tailwindcss 4.3.5, concurrently 10.1.0]
  patterns: [shared package exports TypeScript source, relative imports use .ts extensions, server runs TypeScript directly in development]
key-files:
  created: [package.json, packages/shared/src/protocol/version.ts, packages/server/src/http.ts, packages/client/src/main.ts, e2e/smoke.spec.ts, scripts/capture-prototype.mjs, .planning/phases/01-walkable-campus/01-PARITY.md]
  modified: [.gitignore]
key-decisions:
  - "Client dev server uses port 5180 because 5173 was taken by another program on this machine"
  - "Lockfile was created with npm 11; npm 10 installs from it"
completed: 2026-12-24
status: complete
---

# Phase 1 Plan 01: Project Workspaces and Baseline Summary

**The project runs, builds and tests with one command each, and the prototype's look and defects are on record.**

## Task Commits
1. **Task 1: Workspaces and scripts** - `d0c9acc`
2. **Task 2: Prototype baseline and parity list** - `32573af`
3. **Task 3: Browser smoke test** - `3e9d742`

## Verified
- After a clean `npm ci`: typecheck and build exit 0, 2 unit tests and 2 browser tests pass
- `npm run dev` serves the client on 5180 and /health on 2567, both on localhost only, and stops cleanly
- The built server answers /health and exits 0 on SIGTERM
- 12 reference pictures, all viewed; `original-code/` unchanged

## Deviations from Plan
- Port 5180 instead of Vite's default 5173 (see key decisions).
- npm 10.9.4 crashes while resolving `vitest@5.1.0` without a lockfile. The lockfile was made with npm 11. README explains how to add packages.
- The minimum Node version is 22.18, not 22.12, because development runs the server's TypeScript directly.
- Added a HOST setting so the development server listens on localhost only (T-01-02).

## Found in the Reference Pictures
Not in the earlier defect notes, now in 01-PARITY.md: cut-off sign text, the bóng bàn sign inside its wall, no visible shadows, washed-out colour, near-identical time presets, and the avatar's eyes drawn as rings over the hair.

## Notes for Later Plans
- `npm run dev:lan` was not run; plan 01-05 uses it.
- Vite warns that the bundle is over 500 kB (130 kB compressed). That is Three.js; no action needed now.

## Next Plan Readiness
01-02 can start: add shared modules under `packages/shared/src` and export them from `index.ts`.
