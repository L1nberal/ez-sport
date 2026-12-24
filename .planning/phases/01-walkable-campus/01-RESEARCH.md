# Phase 1: Walkable Campus - Research

**Researched:** 2026-12-24
**Sources:** full read of `original-code/racket_campus_3d_ui_design_system.html`, `.planning/research/*`, npm registry
**Confidence:** HIGH for prototype facts and packages; MEDIUM for look targets; phone behaviour needs a real device

## Decisions

Owner direction (2026-12-24): the style, art and graphics must be fancy and smooth.
Everything else below is a planning assumption the owner can change.

| ID | Decision | Why |
|----|----------|-----|
| A-01 | npm workspaces `packages/shared`, `packages/client`, `packages/server`; `original-code/` untouched | Resolves the layout conflict between STACK.md and ARCHITECTURE.md |
| A-02 | Phase 1 server is a small Node HTTP process with `/health` and a protocol version; Colyseus arrives in Phase 4 | FND-01 needs the server package to exist; nothing uses rooms yet |
| A-03 | Playable area is x -42..42, z -39.2..39.2: the campus plus the pavement outside each gate, stopping before both roads. Stored as data | The backdrop is Phase 2; riverfront access can be opened then by changing data |
| A-04 | Click-to-run uses grid A* with line-of-sight smoothing | Straight-line running is what stuck on the fountain |
| A-05 | The avatar is the prototype's chibi rebuilt with smooth animation; the modelled chibi is Phase 2 | Roadmap note |
| A-06 | Cầu lông shows "Đang hoàn thiện"; pickleball and bóng bàn show "Sắp ra mắt"; stalls show "Quầy sắp mở" | Matches are Phase 3, snacks Phase 3 |
| A-07 | Studio, shop, time-of-day and online buttons are not shown until they work | No dead buttons |
| A-08 | Default player name is "Khách"; prototype text such as "PHASE 3" is dropped | Public game |
| A-09 | Versions stay on the researched pins although newer ones exist | Known-good set; upgrade deliberately |

## Look and Motion Targets (Phase 1)

The full art pass is Phase 2. Phase 1 must already look polished and move smoothly:

- Rendering: ACES tone mapping, sRGB output, one warm sun plus hemisphere light, soft shadows over the area around the player, gradient sky with haze that hides the empty horizon, subtle bloom on desktop only.
- Shape language: rounded edges (`RoundedBoxGeometry`), warm saturated palette, no bare grey boxes; grass colour variation and instanced grass tufts and flowers.
- Movement: velocity eases in and out; the body turns smoothly; limbs blend between idle, run and jump; idle breathing; small squash on landing; a soft contact shadow.
- Camera: critically damped follow, independent of frame rate; smooth drag with light inertia; pulls in instead of passing through buildings.
- UI: glass panels from the prototype; 150-250 ms ease-out transitions on transform and opacity only; press feedback on every button; `prefers-reduced-motion` respected.
- Smoothness: 60 fps on the development desktop; no frame over 50 ms during 30 s of running after load.

## Prototype Facts to Port (metres; +z south, -z north)

| Item | Position and size | Collider |
|------|-------------------|----------|
| Player | spawn (0, 16.5); speed 9.2 m/s; jump velocity 9.8; gravity 24 | circle r 0.5 |
| Fountain | (0, 0); basin radius 4.6; rotating trophy at y 3.5 | circle r 4.6 |
| Plaza | radius 17 | none; build flat, top at y 0.03 |
| Paths | N-S 7.2 x 74, E-W 64 x 7.2 | none; build flat, top at y 0.02 |
| Fence | x ±42, z ±36; openings x -5.5..5.5 south, x -4.8..4.8 north | boxes 0.4 either side of the line |
| South gate columns | (±5.5, 36), 1.4 square, 6.2 high | box |
| North gate columns | (±4.8, -36), 1.1 square, 5.2 high | box |
| Cầu lông arena | centre (0, -24.5), 20 x 12.5, 7.5 high, barrel roof | box |
| Pickleball arena | centre (-28, 0), court 14 x 19, canopy 15.5 x 20 at y 7.2 | box 14 x 19 (closed off by a low barrier) |
| Bóng bàn arena | centre (28, 0), octagon radius 8.8 | circle r 8.8 |
| Stalls | (-10.5, 10.5) cá viên; (10.5, 10.5) trà tắc; body 3.2 x 2.0; seller at local z -1.4 | box local x ±1.8, z -2.0..1.2 |
| Trees (16) | (±12,-12) (±14,18) (±24,±18) (±35,±26) (±18,±39) | circle r 0.5 |
| Lobby NPCs | Minh Hoàng (-5.5,-8), Thảo Vy (6.2,-5), Hữu Phước (-6.8,6.5) | circle r 0.5 |
| Trigger zones | cầu lông (0,-15) r 4.2; pickleball (-16.5,0) r 4.2; bóng bàn (16.5,0) r 4.2; cá viên (-7.5,10.5) r 3.4; trà tắc (7.5,10.5) r 3.4 | none |
| Camera | FOV 46, distance 13.5, height 3 + pitch*8, pitch 0.12..1.15 (start 0.34), look at y + 1.8 | - |

Camera-relative movement at yaw `a`: forward is (-sin a, -cos a), right is (cos a, -sin a) in (x, z).

Defects that must not be ported: fixed `dt`; click-to-run adding camera yaw to a world direction, overriding WASD and never timing out; no colliders on trees and NPCs; circles on rectangular buildings; no outer boundary; static FPS counter; `three.min.js` loaded twice; default shadow frustum; no touch input; feet sinking into raised plaza and paths.

## Package Legitimacy Audit

Checked on the npm registry on 2026-12-24. None has a postinstall script.

| Package | Version | Repository | Licence | Verdict |
|---------|---------|------------|---------|---------|
| three | 0.187.0 | mrdoob/three.js | MIT | [OK] |
| @types/three | 0.187.0 | DefinitelyTyped | MIT | [OK] |
| vite | 8.3.8 | vitejs/vite | MIT | [OK] |
| typescript | 7.0.2 | microsoft/TypeScript | Apache-2.0 | [OK] |
| vitest | 5.1.0 | vitest-dev/vitest | MIT | [OK] |
| @playwright/test | 1.65.1 | microsoft/playwright | Apache-2.0 | [OK] |
| tailwindcss, @tailwindcss/vite | 4.3.5 | tailwindlabs/tailwindcss | MIT | [OK] |
| concurrently | 10.1.0 | open-cli-tools/concurrently | MIT | [OK] |
| @fontsource/be-vietnam-pro | 5.3.1 | fontsource/font-files | OFL-1.1 | [OK] |
| @types/node | 22.20.8 | DefinitelyTyped | MIT | [OK] |

Local Node is 22.21.1, which satisfies every engine range.

## Pitfalls That Apply

From `.planning/research/PITFALLS.md`: 3 (frame-coupled simulation), 7 (draw calls), 9 (context loss), 10 (pixel ratio), 11 (shadows), 13 (r128 migration look), 14 (key focus), 15 (click-to-run), 27 (iPhone Safari), 30 (font before text textures), 32 (carrying defects forward).
