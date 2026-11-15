# Project Research Summary

**Project:** ez-sport (Đà Nẵng campus racket-sports game)
**Domain:** Public browser 3D multiplayer racket-sports game: shared live campus lobby, badminton (cầu lông) vs bot and online (singles and doubles), desktop and phone browsers, guest play, Vietnamese-first UI
**Researched:** 2026-11-15
**Confidence:** MEDIUM overall

## Executive Summary

ez-sport is a browser 3D social sports game. Its value is a living Đà Nẵng campus where players meet, then play short badminton matches against bots or other players. Experts build this as three layers: a pure-TypeScript simulation shared by browser and server, a thin 3D client on a fixed-timestep loop, and an authoritative Node game server for shared presence and online matches. Recommended stack: Three.js r187, Vite 8, TypeScript 7 (typecheck only), Colyseus 0.18 on one always-on Node container, and a custom shuttle integrator (no physics engine) in a shared package.

Build the single match authority first and host it in two places: in the browser for bot matches (no server), and inside a Colyseus `MatchRoom` for online matches. Campus presence comes before the online match because it is low-stakes and proves transport, hosting and interpolation. Netcode is split by traffic class: own avatar predicted, remote players interpolated, presence low-rate, shuttle event-driven from hit events. Scoring and serve rules are data (`classic21` now, `bwf3x15` planned) because BWF's 3x15 change is effective 4 January 2027.

Main risks: (1) online hit resolution under latency, the highest-risk engineering item; (2) mobile performance and iOS failures (draw calls, texture memory, context loss, viewport, audio unlock, 7-day storage eviction); (3) an unresolved Vietnam legal question (Decree 147/2024) that must be answered before public launch; (4) carrying prototype defects forward by porting code instead of specifications. Mitigations are in the phase plan: shared sim tests from day one, a network emulator before the online match is done, a device test matrix, a parity list, and a written legal note as a blocking item.

## Key Findings

### Recommended Stack

Keep Three.js but upgrade r128 to r187 and pin it. Use TypeScript 7 for typechecking only, Vite 8 for bundling, npm workspaces (`client/`, `server/`, `shared/`). Colyseus 0.18 (server `colyseus@0.18.12` with `@colyseus/schema@5.0.48`; client `@colyseus/sdk@0.18.10`). Custom quadratic-drag shuttle code in `shared/`. Host the static client on Cloudflare Pages and the game server on one always-on Fly.io machine (or small VPS) with TLS and WebSocket pass-through. Avoid sleeping free tiers, Durable Objects for the match loop, Socket.IO, and Rapier in v1.

Core technologies:
- Three.js r187 (WebGLRenderer): renderer; WebGPU deferred.
- Vite 8 and TypeScript 7: build and typecheck; type-aware ESLint blocked until TS 7.1 API.
- Node 22 LTS: required by Colyseus 0.18 and Vite 8.
- Colyseus 0.18 plus schema 5.0.48 and SDK 0.18.10: rooms, matchmaking, binary state diffs.
- Custom shuttle integrator in `shared/`: fixed-step, quadratic drag, gravity, analytic contacts.
- Preact 11 for menus; DOM for HUD; Tailwind 4 via Vite plugin.
- glTF-Transform with meshopt and WebP.
- Testing: vitest (sim), `@colyseus/testing` and `@colyseus/loadtest` (server), Playwright (mobile smoke).

Version requirements: Colyseus and SDK on the same 0.18.x minor; install `@colyseus/schema@5.0.48` explicitly; `three` and `@types/three` pinned equal; use `three/addons/...`; `outputColorSpace` not `outputEncoding`; avoid `PCFSoftShadowMap`; server must be always-on, WSS on 2567 behind TLS, not serverless.

### Expected Features

Must have (table stakes):
- Shared campus: frame-rate-independent movement (keyboard and touch), visible remote avatars, name tags, online count, collisions and world bounds, minimap and working "go to", graphics quality with phone default, preset emotes, localStorage avatar.
- Avatar customiser: 4 to 6 hair styles, 4 to 6 faces with blink, colours, live preview, same avatar everywhere.
- Badminton: correct singles and doubles court; shuttle with strong drag; swing-to-hit timing window with quality feedback; serve, normal, clear, drop, smash; rules-correct serve and service court by score parity; config-driven scoring; fault calls; score HUD and server indicator; pause or forfeit; rematch on results.
- Bots: singles bot with three tiers; bot doubles partner; bots fill empty seats, labelled as bots.
- Online: live room list (singles or doubles filter, seats), create and join by code, quick match with bot fill after about 10 to 20 s, ready-up and countdown, host controls, no mid-match join, reconnect grace (about 20 to 30 s) then bot takeover.
- Mobile: floating left-thumb joystick; right-half swing zone with aim cue; three modifier buttons; landscape lock with rotate prompt; gesture suppression; keyboard and mouse parity via one action layer; device-matched hints.
- Onboarding: optional nickname, playable in about 30 s, short first-match guide with skip, Vietnamese-first copy (cầu lông, giao cầu, cú smash), guest-data warning.

Should have (differentiators): Đà Nẵng backdrop with day, sunset and night presets that change lighting; night fireworks; readable shot-quality feedback; a genuinely hard bot tier; scripted ambient NPCs; a handful of campus-themed cosmetics earned by play; haptics on supported devices (enhancement only).

Defer: net shot, court-side spectators, replays, more cosmetics, English UI (v1.x). Accounts, cross-device progress, leaderboards, ranked (v2+). Pickleball and table tennis (v2+; core must be sport-agnostic now). Free-text chat (v2+).

Anti-features to keep out of v1: mid-match join, silent bot substitution, Magnus spin or string-tension simulation, stamina or injury, monetisation or loot boxes, large cosmetic catalogue, long mandatory tutorial, password-protected rooms.

### Architecture Approach

One pure-TypeScript simulation package (`shared/`, no Three.js, no DOM, no Colyseus) holds movement, sport core, badminton rules, bot controllers and protocol types. A `MatchAuthority` with `step(inputs, dt)` runs identically in a `LocalTransport` in the browser (bot match) and inside a Colyseus `MatchRoom` (online). Renderer and UI consume the same `MatchSnapshot` and `MatchEvent` stream in both modes. Fixed-timestep engine (60 Hz sim, render interpolation, clamped delta, pause on hidden tab). Colyseus imports confined to `client/src/net/` and `server/src/rooms/`. Sim uses slots 0 to 3, never account or guest IDs; identity lives at the room boundary; profile storage behind `ProfileRepository` with `schemaVersion`. Sports are `SportDefinition` data plus rule modules.

Major components:
1. Engine and SceneManager: one rAF loop with accumulator; scenes own and dispose GPU objects; renderer and asset cache app-wide.
2. InputManager: keyboard, pointer and touch into one `InputFrame` per tick with monotonic `seq`; camera-relative conversion once.
3. Shared sim: movement, sport core, badminton definition (drag, scoring and serve config), `MatchAuthority`.
4. Bot controllers: FSM per role; `decide(observation, tick) -> InputFrame`; difficulty = reaction delay, aim noise, positioning; same input API as humans.
5. MatchSession (client): `BotMatchSession` and `OnlineMatchSession` with one interface.
6. Server rooms: `CampusRoom` (presence 10 to 15 Hz, clamp, interest-range relay, capacity sharding) and `MatchRoom` (one `MatchAuthority`, 60 Hz, input queue by seq, bots for empty seats, lag-compensated hits, reconnect grace).
7. Net adapter: `NetClient`; prediction for own avatar; interpolation for others.
8. UI overlay: DOM only; vi strings.
9. AssetManager and ProfileRepository: manifest with licence per asset (build-time check); localStorage with schema version.

Netcode per traffic class: presence low-rate, no rollback; own avatar predicted; remote players interpolated (about 100 to 150 ms); shuttle event-driven (hit event with tick, position, velocity; each host integrates same drag); hit resolution server-authoritative with bounded lag compensation (about 150 to 200 ms, racket and avatar only). Strict determinism only on re-simulated paths: `+ - * /` and `Math.sqrt` only; no `Math.sin`, `Math.cos`, `Math.random` there.

Build order: Foundation, then (Campus port in parallel with Badminton core), then Offline match, then Campus presence online, then Online match, then Polish, More sports, Accounts.

### Critical Pitfalls

1. Shuttle tunnels through racket and net at smash speed. Swept test every tick (segment vs racket disc or capsule over swing arc; net as thin segment), or substep. Verify at 30, 60, 120 Hz. Do not rely on engine CCD for the shuttle.
2. Linear damping as shuttle drag. Implement quadratic drag `F = ½ρCdA|v|v`; tune `Cd·A/m` and gravity in one constants file; calibrate with a landing-distance harness (full-power clear near back line; drops dive steeply).
3. Frame-coupled sim and spiral of death. Fixed step with accumulator, clamped delta, render interpolation, pause on `visibilitychange`, no wall-clock in sim. Verify identical speed at 60 and 120 Hz and no burst after a 10-second background.
4. Client-authoritative hits or score online. Server owns shuttle and score; clients send inputs; validate swing speed, aim, cooldown and reach; rate-limit; never use client time as sim time.
5. Lag compensation applied to the shuttle. Rewind only racket and avatar pose (bounded about 150 to 200 ms); resolve contact at the authoritative tick; send hit event with launch state; immediate local swing feedback. Test at 80, 150, 250 ms RTT with jitter.
6. Vietnam legal exposure (Decree 147/2024). Get written Vietnamese counsel advice before public launch: whether a free guest game is an "online game"; whether nicknames or future chat trigger duties; what applies if the server is offshore. Track Vietnam monthly visits from day one. Region as configuration.
7. Draw calls and avatar clones on phones. Measure `renderer.info.render.calls` on mid-range Android and iPhone; merge static geometry; `InstancedMesh` for repeats; shared materials; `SkeletonUtils.clone`; LOD and avatar cap. Budget (about 150 at busiest view) is a forum-sourced hypothesis.
8. Texture memory and iOS crashes. Per-role texture budget; power-of-two; mipmaps; bake canvas textures once and drop canvases; WebP or KTX2; dispose on transitions; memory overlay.
9. WebGL context loss unhandled. Listen for `webglcontextlost` with `preventDefault()`; rebuild on restored from CPU-side recipes; keep save and match state outside renderer; test with `WEBGL_lose_context`.
10. Bloom and DPR on phones. Cap pixel ratio (about 1.5); half-resolution bloom; bloom as quality tier; debounced resize.
11. Shader compile hitches. `renderer.compile()` during loading; constant light counts across presets.
12. r128 migration changes the look. Capture prototype reference frames (day, sunset, night; desktop and phone) before porting; set `colorSpace`; retune lights against baseline; pin version.
13. Keyboard focus and Vietnamese IME. Scope game keys to canvas or ignore when a text field is focused; ignore `isComposing` and keyCode 229; real DOM `<input>` for names; test Telex and VNI.
14. Doubles bots fighting over shuttle or ignoring partner. Roles per rally with hysteresis; one claimed hitter per shuttle with grace window for human partner; test all seat combinations.
15. Bot fairness. Define fair as error frequency and timing; per-shot reaction delay; bounded prediction error; situational shot weights; calibrate by headless win rate, rally length, error rate.
16. Scoring and rule bugs. Rules spec file; unit-test serve, rally, point, game, match including deuce, cap, doubles rotation, parity; fixed tolerance line calls; per-point log.
17. iOS guest-save eviction. Safari 7-day cap on script-writable storage. Vietnamese export and import code; save to localStorage and IndexedDB with version and checksum; no persistence promise until export exists.
18. Campus O(n²) presence. AOI cells; channels capped at about 40 to 60 ("Đà Nẵng 1, 2, …"); lower rate for far avatars; load-test at 100 to 200 simulated clients.

## Implications for Roadmap

Phase order reconciles ARCHITECTURE build order with PITFALLS P0 to P7. Phases 2 and 3 parallel; 5 and 6 parallel.

### Phase 1: Foundation and Pipeline
Rationale: loop, protocol version, save schema, licence manifest, visual baseline and parity list are cheap now and costly later.
Delivers: npm workspaces (`shared/`, `client/`, `server/` or `packages/`, pick one); Vite 8, TS 7, lint, vitest; Three r187 pinned; fixed-step engine; SceneManager skeleton; AssetManager with licence check; GuestProfileStore with `schemaVersion` and export format; UI shell with vi strings; protocol version in handshake; prototype reference screenshots (day, sunset, night; desktop and phone); parity list (fix, keep, drop); CI for typecheck, tests, build.
Avoids: 3, 13, 25, 26, 32, 33, 8.

### Phase 2: Campus Port and Mobile Performance Baseline
Rationale: the campus is the core promise; phone performance must be measured before the art pass grows.
Delivers: campus on shared movement; AABB colliders and bounds; instanced and merged world builders; day, sunset, night presets with constant light counts; quality tiers in one config; `renderer.compile` at load; context-loss handling; self-hosted Vietnamese font with load gate; draw-call and texture budgets with overlay; mid-range phone spike.
Uses: Three r187, `three/addons`, glTF-Transform meshopt.
Avoids: 7, 8, 9, 10, 11, 12, 30, 31, 27.
Research flag: device testing.

### Phase 3: Badminton Core (Shared Sim)
Rationale: shuttle, rules and MatchAuthority are the highest-leverage shared code; testable headless.
Delivers: court geometry (singles and doubles); shuttle integrator with quadratic drag, gravity, swept contacts (racket, net, court, ground); constants file; landing harness; `classic21` and `bwf3x15` config including change-of-ends; fault rules and line tolerance; `MatchAuthority.step` with snapshot and events; deterministic replay tests (state hash); headless bot-versus-bot in CI; per-point log.
Avoids: 1, 2, 16 (scoring), 4 (by keeping sim pure).
Research flag: verify BWF dimensions, current rules and 3x15 amendments (clauses 7, 8, 16); smash speed about 80 m/s (verify).

### Phase 4: Input, Touch and Onboarding Controls
Rationale: one action layer before bots and online are built on it; fix prototype input bugs here.
Delivers: InputManager producing one `InputFrame` per tick; camera-relative conversion with 0, 90, 180, 270 tests; click-to-run with timeout and cancel; focus-aware keys and IME-safe events; joystick and swing zone with aim cue; modifier buttons; `dvh`/`svh` and safe-area insets; `touch-action` and gesture suppression; `pointercancel` and `touchcancel` release inputs; landscape prompt; audio unlock in first tap; device-aware hints.
Avoids: 14, 15, 27, 28.
Research flag: swing and joystick sizing weakly sourced; validate on phones.

### Phase 5: Offline Match (Bots and Arena Flow)
Rationale: first playable milestone; no server; proves the single authority in the browser.
Delivers: bot FSM using `InputFrame` API; three tiers with reaction delay, aim noise, positioning limits; situational shot selection; singles bot; doubles partner with zones and shot claim; `BotMatchSession` with `LocalTransport`; arena lobby (offline list), arena and match scenes; results with rematch and back to campus; first-match guide with skip; practice court; quick and standard presets.
Avoids: 15 (bot fairness), 14 (doubles coordination), 2 (separate code path anti-pattern).
Research flag: tier numbers from playtesting; doubles coverage needs design pass.

### Phase 6: Shared Campus Presence (Online)
Rationale: lowest-stakes online work; proves transport, hosting, interpolation before match netcode. Parallel with Phase 5.
Delivers: `CampusRoom` with Schema state, speed and bounds clamp, AOI cells, channels capped at about 40 to 60 with real counts; publish at 10 to 15 Hz; interpolation (about 150 ms); `NetClient` adapter; canvas-sprite name tags with cache; presets and chat bubbles; name validation (length, Vietnamese diacritics allowed, blocklist), server-assigned session IDs, rate limits; room transitions as state machine with failure path; offline fallback; guest token designed to upgrade to account.
Avoids: 18 (O(n²)), 19 (room races), 28 (name XSS), 20 (localhost testing begins).

### Phase 7: Online Match Netcode
Rationale: highest-risk work; builds on shared authority, match view and campus room. Not done until network-conditioned tests pass.
Delivers: `MatchRoom` wrapping `MatchAuthority` at 60 Hz; input queue by seq; own-avatar prediction and reconciliation (spike Colyseus predict API against shuttle and swept hits first); remote interpolation; swing and hit protocol with bounded lag compensation; hit event with tick, position, velocity; shuttle replay with divergence correction; server validation of swing speed, aim, cooldown, reach; room list, codes, quick match with bot fill; ready-up and host controls; no mid-match join; reconnect grace (about 20 to 30 s) and visible bot takeover, resumed only at rally boundary; network emulator at 80, 150, 250 ms RTT, 2 to 5 percent loss, jitter; metrics (RTT, snapshot age, input-to-hit, rejected swings).
Avoids: 4, 5, 17 (doubles claim server-side), 20, 23, 22.
Research flag: YES. Prototype lag-compensated hits against projectile behaviour with emulator; decide transport on measured burst data.

### Phase 8: Public Deployment and Launch Gate
Rationale: blocked until legal advice and load and device tests pass.
Delivers: Cloudflare Pages client (`index.html` no-cache; hashed assets immutable); Fly.io always-on (`min_machines_running = 1`, no auto-stop) or VPS, Docker `node:22`, WSS, WebSocket idle ping, graceful SIGTERM, player-independent health check; region by measured RTT from Đà Nẵng; load test at 100 to 200 clients; sustained device test (10 minutes, 5 matches, 20 percent battery, Low Power Mode); old-tab-after-deploy test; Vietnam visit tracking; written counsel note in `.planning/`; credits screen from asset manifest; cost estimate.
Avoids: 6 (legal, blocking), 24 (sleep), 25 (deploy drift), 21 (load), 31.
Research flag: YES for hosting prices (Hetzner conflict; Colyseus Cloud unpriced) and legal.

### Phase Ordering Rationale
- Foundation first: cheap now, expensive to retrofit.
- Shared sim before client match code: one authority, no drift.
- Campus presence before online match: low-stakes transport test.
- Input layer before bots: bots use the human input API, no physics cheating.
- Mobile performance measured in Phase 2, before the art pass.
- Legal and hosting last but blocking for launch; raise legal now because it affects presence and rooms.

### Research Flags

Needs deeper research (`/gsd-plan-phase --research-phase <N>`):
- Phase 3: BWF rules and 3x15 text; drag calibration; smash speed.
- Phase 5: tier targets via playtest; doubles claim logic.
- Phase 7: predict API fit; projectile lag compensation; transport decision.
- Phases 2 and 4: real-device mobile tests.
- Phase 8: provider pricing and idle behaviour; Vietnamese legal advice on Decree 147/2024.

Standard patterns (skip research-phase):
- Phase 1: Vite, workspaces, versioned protocol, fixed-step loop.
- Phase 6: grid AOI, channels, interpolation (load test still required).
- Phase 5 flow and results: standard once the sim exists.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | MEDIUM-HIGH | Versions verified on npm 2026-11-15; netcode, physics choice, prices MEDIUM; Hetzner LOW-MEDIUM |
| Features | MEDIUM | Table stakes well-founded; 3x15 MEDIUM (full text unread); bot tiers, swing controls, reconnect timings are assumptions |
| Architecture | MEDIUM-HIGH | Netcode patterns HIGH (Gambetta, Fiedler, Colyseus docs); predict fit and WebTransport unverified; prototype not read in full |
| Pitfalls | MEDIUM | Many items training-knowledge; iOS items forum-sourced; Vietnam legal from law-firm summaries |

Overall confidence: MEDIUM. Stack and architecture are enough to start the roadmap. Uncertainty concentrates in netcode feel, phone performance and iOS behaviour (device-only), and rules and legal details (need primary sources).

### Gaps to Address
- Scoring preset at launch: FEATURES says 3x15 (21 to 15 points, cap 21) effective 4 Jan 2027; PITFALLS uses rally-to-21 cap 30 from training. Implement both as config; decide default at roadmap time against launch date; verify amended clauses 7, 8, 16 before the rules phase closes.
- Vietnam legal (Decree 147/2024): applicability to a free guest game and offshore server unresolved. Raise now; counsel note in `.planning/`; blocking for Phase 8; design constraint for Phases 6 and 7.
- Netcode feel and hit resolution: spike in Phase 7 with emulator; keep `NetClient` as only Colyseus boundary.
- Mobile and iOS behaviour: real-device matrix in Phases 2, 4, 8 with per-phase acceptance.
- Bot tiers and doubles: targets set in Phase 5, tuned by headless runs and playtests.
- Folder layout: STACK (`client/`, `server/`, `shared/`) vs ARCHITECTURE (`packages/*`); pick one in Phase 1.
- Mesh compression: default meshopt; record in asset pipeline spec.
- Tick rates: match patch rate (Colyseus default 50 ms vs 60 Hz) and shuttle snapshot rate (30 Hz suggested); measure in Phase 7.
- Hosting: Fly.io about $3.69/month for shared-cpu-1x 512 MB (verified); Hetzner conflicting; Colyseus Cloud unpriced; confirm in Phase 8.
- Asset licences: Kenney CC0; Quaternius per pack; Poly Haven unverified; no CC0 model for Cầu Rồng or Sun Wheel (procedural or in-house). Manifest per asset; credits screen.
- iOS guest-save eviction: export and import in Phase 1 save format; no persistence promise until export exists.
- Prototype not read in full: verify parity list and migration map against code in Phase 1.

## Sources

### Primary (HIGH)
- npm registry metadata (checked 2026-11-15): three 0.187.0, vite 8.3.8, typescript 7.0.2, colyseus 0.18.12, @colyseus/schema 5.0.48, @colyseus/sdk 0.18.10, @colyseus/testing 0.18.6, @colyseus/loadtest 0.18.4, @gltf-transform/cli 4.5.1, vitest 5.1.0, playwright 1.65.1, tailwindcss 4.3.5, preact 11.2.0
- Three.js migration guide and releases (r128 to r187)
- Colyseus docs (deployment, determinism, prediction, reconnection, FAQ)
- Vite 8 announcement
- Gaffer On Games, "Fix Your Timestep"
- Gambetta, Fast-Paced Multiplayer series
- Rapier determinism guide
- Fly.io pricing; Cloudflare Pages limits
- Kenney support page (CC0)
- BWF Laws summary (3x15 effective 4 Jan 2027)

### Secondary (MEDIUM)
- BWF 3x15 news (search result, not opened)
- Switch Sports guides (Samurai Gamers, GGRecon)
- Rematch reviews (Press Start, The Sixth Axis, Xbox Tavern)
- Gather and WorkAdventure docs
- TypeScript 7 coverage (InfoQ, Visual Studio Magazine)
- WebGPU status (search summaries)
- ICME09 shuttlecock drag study
- Game Developer sports-AI fairness analysis; GameAIPro racing chapter
- DFDL, Tilleke & Gibbins, Vietnam Briefing (Decree 147/2024 summaries)
- WebKit Bugzilla 289601, 232357, 266559; Safari 13.1 storage cap (Michael Tsai)
- three.js forum threads (r152, r155, shadows, iOS viewport)

### Tertiary (LOW, needs validation)
- Battlefield 6, Marvel Rivals, Badminton Clash, Awesomenauts complaints
- Mobile control tutorials (cursa, abratabia, kindatechnical, coherent-labs)
- Draw-call and texture budgets (forum figures)
- Hetzner pricing (conflicting); Colyseus Cloud pricing (unverified)
- Quaternius and Sketchfab licence summaries
- Training items to verify: BWF court dimensions (13.40 m; singles 5.18 m, doubles 6.10 m; net 1.55 m and 1.524 m), shuttle mass and skirt diameter, smash speed (about 300 km/h), iOS Vibration and orientation limits, Low Power Mode frame cap, Tailwind Play CDN guidance

---
*Research completed: 2026-11-15*
*Ready for roadmap: yes, with blocking items: 3x15 preset decision, Vietnam legal note, Phase 7 netcode spike*
