# Stack Research

**Domain:** Public browser-based 3D multiplayer racket-sports game (chibi style, shared live campus, badminton vs bot and online, desktop and phone browsers)
**Researched:** 2026-11-15
**Confidence:** MEDIUM-HIGH (versions HIGH; networking, hosting and physics choices MEDIUM)

**Verification note:** Context7 MCP tools were not exposed in this session, so versions were read from the npm registry (`https://registry.npmjs.org/<pkg>/latest`, which carries publish dates) and library claims were checked against official docs and release pages. Items marked "not verified" were not checked against a primary source in this session.

## Recommended Stack

### Core Technologies

| Technology | Version (latest verified) | Purpose | Why Recommended |
|------------|---------------------------|---------|-----------------|
| Three.js | **0.187.0** (r187, published 2026-10-30) | 3D renderer | Keep Three.js (the brief fixes it as the incumbent), but move from r128 to r187. r128 is about five years and roughly 60 revisions behind; the prototype's lighting, colour and shadow code will not port without changes (see "Migration" below). Use the `WebGLRenderer` for v1. |
| @types/three | **0.187.0** (matches three) | TypeScript types | Keep the `@types/three` version equal to the `three` version. |
| TypeScript | **7.0.2** (published 2026-07-08) | Language and typecheck (`tsc --noEmit`) | TypeScript 7 is the first stable release on the native Go compiler, and reports 8–12x faster full builds. Use it for typechecking only; Vite does transpilation. Caveat: the stable programmatic API is not yet in 7.0, so `typescript-eslint` type-aware rules are blocked until 7.1. Run ESLint without type-aware rules for now. |
| Vite | **8.3.8** (published 2026-11-11) | Dev server, bundler, static build | Standard for TypeScript browser projects with no framework. Vite 8 moved to Rolldown and Oxc (Rust), and the announcement says most configs convert automatically. Needs Node `^20.19 \|\| >=22.12`. |
| Node.js | **22 LTS** | Runtime for build and game server | Colyseus 0.18 requires `node >= 22.x`, and Vite 8 accepts 22.12+. One version satisfies both. |
| Colyseus (server) | **colyseus 0.18.12** plus **@colyseus/schema 5.0.48** | Authoritative game server: rooms, matchmaking, state sync | Best fit for this game's shape: one long-lived "campus" room with many avatars, and short match rooms (1v1/2v2). Its Schema state system sends binary diffs to clients, so the server does not hand-roll change tracking. Pin `@colyseus/core` and `@colyseus/ws-transport` to the 0.18.x line they resolve to. |
| @colyseus/sdk (client) | **0.18.10** | Browser client: `joinOrCreate`, state callbacks, `room.send` | Official browser client for Colyseus 0.18. Pair it with `@colyseus/schema@5.0.48`, since the SDK declares that as a dependency. |
| Custom shuttle physics (no engine) | Own code in `shared/` package | Shuttle flight: quadratic drag, gravity, spin later, collision with racket, net, court and ground | The shuttle is the only fast, light, high-drag object. A general rigid-body engine's solver and tunnelling handling add cost and complexity without solving the drag model. A fixed-timestep integrator plus analytic collision (sphere vs racket plane, line vs net, plane vs court) is about a few hundred lines, and the same code runs in the browser and on the server. |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `three/addons` (ships with three) | 0.187.0 | `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`, `GLTFLoader`, `MeshoptDecoder` | Always. Import addons from `three/addons/...`. Do not use `examples/js` (removed in r148). |
| @tailwindcss/vite + tailwindcss | **4.3.5** | Styling for overlays, lobby, character studio | Use it instead of the prototype's Tailwind CDN script. The CDN is fine for a prototype, not for a shipped build. If you prefer no utility framework, plain CSS custom properties are equally valid; keep the glassmorphism tokens either way. |
| preact | **11.2.0** | Stateful UI: lobby room list, character studio, settings, modals | Use for the lobby and menus, where state changes often. Keep the in-world HUD (score, timer, prompts) as direct DOM updates. Skip it if the UI stays mostly static. |
| @gltf-transform/cli | **4.5.1** | Asset compression and cleanup at build time | Run on every imported GLB. Recommended form: `gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress webp`. Use `gltf-transform inspect` first to check what is in each file. |
| @colyseus/testing | **0.18.6** | Server room tests (join, state, message handling) | For server tests in CI, so match and campus rooms are tested without a browser. |
| @colyseus/loadtest | **0.18.4** | Load test the game server | Before picking the instance size and before launch. Use it to get a real "concurrent clients per vCPU/MB" number instead of a guess. |
| vitest | **5.1.0** | Unit tests for `shared/` (physics, scoring, rules, fixed-step) | Run the shuttle and rules tests on the same code the server runs. |
| playwright | **1.65.1** | End-to-end smoke tests, including mobile viewport and touch emulation | Covers the "load campus, enter arena, start bot match" path on desktop and phone-sized viewports. |
| nipplejs | **1.0.4** (published 2026-05-26) | Virtual joystick for touch | Only if the hand-written pointer-event joystick proves awkward. A small custom joystick (pointer events, ~150 lines) avoids the dependency. |
| @dimforge/rapier3d-compat | **0.21.0** (published 2026-09-25) | Rigid-body physics | Not in v1. Consider it only if later features need real rigid bodies (ragdoll-style reactions, physical props, cars or crowd collisions). See "Physics" below. |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| npm workspaces | Monorepo: `client/`, `server/`, `shared/` | Zero extra tooling. Use `shared/` for the shuttle sim, rules and message types, so client prediction and server authority run identical code. Turborepo or pnpm are not needed at this size. |
| ESLint (flat config) + Prettier | Lint and format | Type-aware lint rules are blocked until the TypeScript 7.1 API lands. |
| Docker (`node:22` base image) | Build the server image for deployment | Colyseus's own deployment docs show a `node:22` Dockerfile. Run the compiled output with `node`, not `tsx`. |
| GitHub Actions (or equivalent) | Typecheck, test, build, deploy | Run `tsc --noEmit`, vitest, the Vite build, and the Playwright smoke suite on each push. |

## Installation

```bash
# Client and shared (browser)
npm install three@0.187.0 @colyseus/sdk@0.18.10 @colyseus/schema@5.0.48 preact@11.2.0

# Server (Node 22)
npm install colyseus@0.18.12 @colyseus/schema@5.0.48

# Dev dependencies
npm install -D vite@8.3.8 typescript@7.0.2 @types/three@0.187.0 \
  tailwindcss@4.3.5 @tailwindcss/vite@4.3.5 \
  @gltf-transform/cli@4.5.1 vitest@5.1.0 playwright@1.65.1 \
  @colyseus/testing@0.18.6 @colyseus/loadtest@0.18.4
```

Notes on the install:
- `@colyseus/core` and `@colyseus/ws-transport` come in through `colyseus`; do not pin them separately unless a conflict appears.
- Do not install `@dimforge/rapier3d-compat` in v1 (see Physics).
- `three@0.187.0`'s addons are imported via `three/addons/...`; check the path with the installed package before writing imports.

## Alternatives Considered

| Category | Recommended | Alternative | Why Not the Alternative (or When It Wins) |
|----------|-------------|-------------|------------------------------------------|
| Renderer | Three.js r187, WebGLRenderer | WebGPURenderer (`three/webgpu`, TSL) | WebGPU is now in Safari 26+ on iOS/macOS and in Chrome for Android on supported GPUs, but Firefox Android is not shipping it yet, and the WebGL path is the one the rest of the ecosystem (examples, post-processing chain) is tested on. `WebGPURenderer` falls back to WebGL 2 automatically, so it can be adopted later, but the TSL material code is a rewrite. Revisit after the first public release. |
| Build | Vite 8 | Webpack / Parcel / Rspack | Vite is the default for TypeScript browser projects. Webpack needs more configuration for the same output. Rspack is a reasonable choice if the team already knows it. |
| Typecheck | TypeScript 7.0.x (`tsc`) | TypeScript 6.x | Stay on 7 unless a dependency fails on it. Type-aware ESLint is the only thing you give up. |
| Multiplayer framework | Colyseus 0.18 | Socket.IO 4.8.4 | Socket.IO is a transport with no room model, no state diffing and no matchmaking; you would rebuild all three. Fine for chat or simple events, not for a shared world with many avatars. |
| Multiplayer framework | Colyseus 0.18 | Nakama, Photon, PlayFab | Heavier services and separate SDKs. Consider only if accounts, leaderboards and storage are wanted from day one (they are out of scope for v1). |
| Multiplayer framework | Colyseus 0.18 | PartyKit | Partykit is tied to the Cloudflare platform (Cloudflare acquired it in 2024, per public reports; not verified in this session). Choosing it commits the game server to Workers and Durable Objects. Not recommended for a 60 Hz authoritative match loop. |
| Multiplayer transport | Colyseus default WebSocket | `@colyseus/uwebsockets-transport`, WebTransport | The uWebSockets transport is a performance option if load tests show WebSocket transport is the bottleneck. WebTransport is listed by Colyseus but needs HTTP/3 hosting; not needed for v1. |
| Matchmaking topology | Server-authoritative Colyseus rooms | WebRTC peer-to-peer (PeerJS, Trystero) | Peer-to-peer removes the server cost, but one player is the host, so cheating and host-disconnect handling become your problem. It also does not give the shared campus a single source of truth. Use the server. |
| Physics | Custom shuttle integrator + analytic collision | Rapier 0.21 (`@dimforge/rapier3d-compat`) | Rapier is a strong engine, but this game's hard part is a drag model that is not a standard engine feature, plus deterministic client/server agreement. Owning the shuttle code is simpler to test and to keep identical on both sides. Rapier becomes worth it when real rigid bodies appear in later features. |
| Physics | Custom | cannon-es, Ammo.js | Both are older and not on a clear current release path; Ammo.js is a large WASM build. No advantage over the custom approach for this scope. |
| Compression | glTF-Transform `--compress meshopt` | Draco | Draco compresses geometry only. Meshopt also compresses animation keyframes, and the rigged chibi characters in the campus need animation. Draco remains valid if a specific asset is geometry-heavy and static; its decoder path is deprecating `setDecoderConfig` (r185). |
| UI framework | Preact 11 for menus | React, Vue, Svelte | Preact is React-compatible at a fraction of the bundle size. Svelte is a fine choice too, but would add a second framework and compiler. |
| CSS | Tailwind 4.x (Vite plugin) | Tailwind CDN | The CDN is what the prototype uses; it is not a production pattern (no purge, runtime compile, extra network request). |
| Joystick | Custom pointer-event joystick | nipplejs 1.0.4 | nipplejs works and is small; its last publish was 2026-05-26. Use it if you want a ready joystick, skip it otherwise. |
| Hosting (static client) | Cloudflare Pages (or Workers Static Assets) | Netlify, Vercel, GitHub Pages | All fine for static client assets. Pages' free tier is documented with build, file and size limits (see Hosting). |
| Hosting (game server) | One always-on Node container on Fly.io or a small VPS | Cloudflare Workers + Durable Objects, Render free tier, Railway | See Hosting. Durable Objects do not run the Colyseus runtime and suit sparse traffic better than a continuous match loop. Free tiers that sleep idle services break an always-on multiplayer server. |
| Hosting (managed game server) | Colyseus Cloud | Self-host | Colyseus Cloud is the managed option the docs recommend. Pricing was not verified this session. Consider it if you do not want to run a VPS. |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Three.js r128 (prototype) | Five years of breaking changes: `outputEncoding` became `outputColorSpace` (r152), `examples/js` was removed (r148), physically correct lights became the default (r155, so light intensities need retuning), `PCFSoftShadowMap` was deprecated in WebGL (r182) and removed in WebGPU (r186), WebGL 1 support was removed (r163), `OutputPass` replaced `AdaptiveToneMappingPass` (r153). | Three.js 0.187.0. Re-tune light intensities and tone mapping by eye on the Đà Nẵng scene. |
| `examples/js/...` imports from older guides | Path removed in r148 | `three/addons/...` |
| `renderer.outputEncoding`, `Texture.encoding`, `sRGBEncoding` | Removed in r152 | `outputColorSpace`, `colorSpace`, `SRGBColorSpace` |
| `THREE.PCFSoftShadowMap` | Deprecated in WebGL (r182), removed from WebGPU (r186) | `THREE.PCFShadowMap` (soft in current releases); tune shadow radius and bias |
| `DRACOLoader.setDecoderConfig()` | Deprecated in r185; Draco will always use WASM | Use meshopt for animated assets; if you use Draco, rely on the WASM decoder path |
| Tailwind CDN script in the shipped build | Runtime compile, no purge, extra network request | `@tailwindcss/vite` |
| Rapier for the shuttle in v1 | The shuttle's quadratic drag is not a standard engine feature; you still need custom collision and deterministic client/server agreement; extra WASM payload for little gain | Custom fixed-step integrator in `shared/` |
| Fixed `dt = 0.016` | Makes game speed frame-rate dependent (already a prototype defect) | Fixed-timestep accumulator (e.g., 60 Hz sim step) in the shared sim; render interpolation on the client |
| Socket.IO as the game's netcode | No room, state diff or matchmaking layer; you would build all three | Colyseus rooms and Schema state |
| PartyKit, Durable Objects for the authoritative match loop | Ties the server to Cloudflare Workers; the continuous 60 Hz match loop is a poor fit for the hibernation and request-based model | Colyseus on a Node container |
| Free tiers that sleep idle services for the game server | Players hit a cold start or a dead room list | Always-on paid instance (Fly.io machine or VPS) |
| `typescript-eslint` type-aware rules on TypeScript 7 | Programmatic API not yet stable in 7.0 (targeted for 7.1) | Non-type-aware ESLint for now |
| Node 20 | Colyseus 0.18 requires Node 22 | Node 22 LTS |
| WebGPU as the default renderer for v1 | Mobile support is uneven (Safari 26+, Chrome Android on supported GPUs, Firefox Android not yet); the WebGL path is the safe default | `WebGLRenderer`; revisit post-release |
| Draco-only compression for animated characters | Draco does not compress animation | glTF-Transform `--compress meshopt` |

## Stack Patterns by Variant

**If the game server is a single small instance (expected for v1):**
- Use one Colyseus process in a Docker container (Node 22), behind a TLS terminator that proxies WebSockets to port 2567.
- Because one process handles a campus room plus match rooms at this scale, and the operational cost is one always-on machine.
- Load test before launch and choose the instance size from the result.

**If concurrent players outgrow one process (later, not v1):**
- Add Colyseus's presence and driver packages (`@colyseus/redis-presence`, `@colyseus/redis-driver`) and run several processes behind a load balancer (the Colyseus scalability docs cover this with Traefik).
- Because room routing and presence then need shared state across processes.

**If a match needs only offline bot play (the first thing to ship):**
- Run the same `shared/` simulation in the browser with the bot controller, and skip the server.
- Because the bot-match milestone should not depend on networking; the online version then reuses the same sim.

**If the Vietnamese UI grows into many screens:**
- Keep Preact for menus and add a small router; keep the in-world HUD as DOM updated directly.
- Because menu state is what makes frameworks worth their size.

**If the phone frame rate is low on mid-range devices:**
- Cap `devicePixelRatio` at 1.5–2, use 1024 shadow maps, and bake lighting where possible; keep bloom at half resolution.
- Because the prototype's visual quality must not cost playability on phones (these are design guardrails, not library features; validate on a real device).

## Physics Approach (summary)

- v1 shuttle: `shared/` integrator, fixed step, quadratic drag `F = -½ρ C_d A |v| v` with per-shuttle constants, gravity, and analytic contacts with racket (disk), net (line/plane), court and ground.
- Client predicts the local player's shuttle hits; the server runs the authoritative sim and sends corrections as state.
- Unit-test the trajectory (clear, drop, smash distances) with vitest against known values.
- Revisit Rapier only if a later milestone needs rigid bodies for props, cars or crowd collisions. Its JS packages are versioned separately from the Rust crate (crate `rapier3d` is 0.36.1 on crates.io; npm `@dimforge/rapier3d-compat` is 0.21.0), so pin the npm package and do not assume numbers match.

## Asset Pipeline (summary)

- Sources (CC0 or close to it):
  - **Kenney** (`kenney.nl`): CC0 public domain; attribution not required (verified on Kenney's support page). Good for props, buildings and kit pieces.
  - **Quaternius** (`quaternius.com`): rigged humanoid characters and city/vehicle packs; third-party listings and the Universal Base Characters pack describe CC0, and the pack page lists glTF among formats. The homepage did not state the licence, so **check each pack's licence page before use** and record it.
  - **Poly Haven**: CC0 (not verified in this session).
  - No CC0 model for Cầu Rồng or the Sun Wheel was found in this session; plan to model them procedurally or in-house.
- Record every asset's licence, source URL, and author in a checked-in `ASSETS.md` (or similar); this is a public release.
- Pipeline: source GLB/FBX → gltf-transform `inspect` → `optimize --compress meshopt --texture-compress webp` → commit the compressed GLB. Load with `GLTFLoader` plus the meshopt decoder from `three/addons` (verify the module path in the installed package).
- Textures: WebP in v1. KTX2 (Basis) is an option later; it needs `KTX2Loader`, and gltf-transform supports it via `etc1s`/`uastc` options.

## Hosting (summary)

| Piece | Recommendation | Cost basis (verified this session) | Confidence |
|-------|----------------|-------------------------------------|------------|
| Static client (Vite build) | Cloudflare Pages (or Workers Static Assets, which Cloudflare now also documents) | Free plan: 500 builds/month, 1 concurrent build, 20,000 files per site, 25 MiB per asset. Bandwidth cap not stated on the limits page; verify before launch. | MEDIUM-HIGH |
| Game server (Colyseus, Node 22 Docker) | Fly.io machine, `shared-cpu-1x` 512 MB | $3.69/month per the Fly pricing page; shared IPv4 and inbound transfer free; new orgs have no free tier and no minimum fee. Keep `min_machines_running = 1` and disable auto-stop so rooms are always up. | MEDIUM-HIGH |
| Game server (alternative) | Small VPS (Hetzner Cloud shared plan) with Docker or PM2 behind Nginx/Caddy | Hetzner's main page lists regular-performance shared plans from €5.49/month (excl. VAT), but the regional page showed €16.99+/month for 2 vCPU/4 GB. The two pages conflict, so confirm the live price in the console. | LOW-MEDIUM (price) |
| Managed game server (alternative) | Colyseus Cloud | Recommended by Colyseus docs; pricing not verified. | LOW (price) |
| Not recommended | Cloudflare Durable Objects for the match loop | Durable Objects are billed by requests, duration and WebSocket messages; the hibernation API suits sparse traffic, not a steady 60 Hz match loop. | MEDIUM |

Realistic v1 running cost: roughly the price of one small always-on machine plus a free static host, i.e., single-digit USD per month before any traffic growth. Confirm with a load test.

Requirements the server needs: TLS (`wss://`) through the reverse proxy or platform; route WebSockets to the Colyseus port (2567 by default in the Colyseus docs).

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| three@0.187.0 | @types/three@0.187.0 | Keep the two on the same version. |
| vite@8.3.8 | Node `^20.19 \|\| >=22.12` | Use Node 22 LTS everywhere. |
| colyseus@0.18.12 | Node `>= 22.x`; @colyseus/schema `^5.0.8` (peer); @colyseus/core `^0.18.10` | Install `@colyseus/schema@5.0.48` explicitly, since it is a peer. |
| @colyseus/sdk@0.18.10 | @colyseus/schema `^5.0.8` (dependency); @colyseus/core `0.18.x` (peer) | Keep client and server on the 0.18.x line; SDK and server must match minor versions. |
| @colyseus/testing@0.18.6, @colyseus/loadtest@0.18.4 | colyseus 0.18.x | Dev-only; match the server minor. |
| typescript@7.0.2 | typescript-eslint type-aware rules | Blocked until the TypeScript 7.1 programmatic API; use non-type-aware ESLint. |
| tailwindcss@4.3.5 + @tailwindcss/vite@4.3.5 | Vite 8 | Use matching versions. |
| @dimforge/rapier3d-compat@0.21.0 | (not in v1) | If added later, pin the npm version and check the release notes; Rust crate version numbers differ. |
| WebGPURenderer (three r187) | Safari 26+ (iOS/macOS), Chrome Android on supported GPUs, Firefox Android not shipping | Falls back to WebGL 2 automatically; not the v1 default. |
| UnrealBloomPass / EffectComposer | WebGLRenderer | The WebGPU equivalent is a TSL `BloomNode` (renamed from `AnamorphicNode` in r185); do not mix the two paths. |

## Migration Notes from the Prototype (r128 → r187)

Highest-impact items for the rebuild, grouped by subsystem:
- **Colour and lighting:** colour management is on by default (r152), `outputEncoding` is gone, physically correct lights are the default (r155). Expect the scene to look darker or flatter until intensities and tone mapping are retuned. Use `OutputPass` as the final pass instead of `AdaptiveToneMappingPass`/inline tone mapping (r153/r155).
- **Imports:** `examples/js` is gone (r148); use `three/addons/...`. The prototype's double-loaded `three.min.js` goes away with the bundler.
- **Shadows:** keep `PCFShadowMap`; the default shadow frustum must be set explicitly (the prototype already noted this defect).
- **Loaders:** GLTFLoader and exporter changes since r128 (e.g., node order r148, parent index order r177); fine for new assets, check any legacy `KHR_materials_pbrSpecularGlossiness` assets (support removed r147).
- **Post-processing:** the prototype loaded `UnrealBloomPass` from the old `examples/js` path; in the rebuild import it from `three/addons/postprocessing/` (path not verified against the installed package; confirm at install). The migration wiki does not cover `UnrealBloomPass` itself. Its `BloomPass` resolution parameter was removed in r146.
- **Revision note:** the Three.js migration wiki also lists an r188 entry (in progress); pin to r187 (the latest published release at this date).

## Sources

- npm registry metadata (`https://registry.npmjs.org/<pkg>/latest`, checked 2026-11-15): three 0.187.0, @types/three 0.187.0, vite 8.3.8, typescript 7.0.2, colyseus 0.18.12, @colyseus/core 0.18.28, @colyseus/schema 5.0.48, @colyseus/sdk 0.18.10, @colyseus/testing 0.18.6, @colyseus/loadtest 0.18.4, @gltf-transform/cli 4.5.1, vitest 5.1.0, playwright 1.65.1, tailwindcss 4.3.5, @tailwindcss/vite 4.3.5, preact 11.2.0, nipplejs 1.0.4, @dimforge/rapier3d-compat 0.21.0, socket.io 4.8.4, partysocket 1.3.0, msgpackr 2.1.4 — HIGH (official registry metadata)
- Three.js releases page `https://github.com/mrdoob/three.js/releases` — r187 (30 Oct 2026) is the latest release — HIGH
- Three.js migration wiki `https://github.com/mrdoob/three.js/wiki/Migration-Guide` — breaking changes r128→r188 — HIGH (primary)
- Three.js WebGPURenderer manual `https://threejs.org/docs/pages/WebGPURenderer.html` — WebGL 2 fallback and `forceWebGL` — HIGH
- Vite 8 announcement `https://vite.dev/blog/announcing-vite8` (March 12, 2026) — Rolldown/Oxc, Node requirements — HIGH
- Colyseus docs `https://docs.colyseus.io/` — 0.18 server/client API, transports — HIGH
- Colyseus deployment docs `https://docs.colyseus.io/deployment/` — Docker `node:22`, PM2 fork mode, Nginx/Apache WebSocket proxy to port 2567, Colyseus Cloud — HIGH
- Rapier blog `https://dimforge.com/blog` — 2026 posts (soft bodies Sept 2026; Q3 report Oct 2026) — MEDIUM (excerpt only)
- crates.io API `https://crates.io/api/v1/crates/rapier3d` — crate 0.36.1 (updated 2026-10-10) — HIGH
- gltf-transform CLI docs `https://gltf-transform.dev/cli` — draco, meshopt (geometry and animation), webp, etc1s/uastc — HIGH
- Kenney support page `https://kenney.nl/support` — CC0, attribution not required — HIGH
- Quaternius pack page `https://quaternius.com/packs/universalbasecharacters.html` (via search) — CC0 per listing, glTF/FBX formats — MEDIUM (verify per pack)
- Cloudflare Pages limits `https://developers.cloudflare.com/pages/platform/limits/` — free plan limits — HIGH
- Cloudflare Durable Objects pricing (search results, `https://developers.cloudflare.com/durable-objects/platform/pricing`) — hibernation billing; free-plan details conflict between mirrors — MEDIUM
- Fly.io pricing `https://docs.fly.io/about/pricing` — shared-cpu-1x 256 MB $2.19/mo, 512 MB $3.69/mo; no minimum fee for new orgs — HIGH (primary, undated page)
- Hetzner Cloud `https://www.hetzner.com/cloud` and `https://www.hetzner.com/cloud/regular-performance/` — conflicting price points — LOW-MEDIUM (confirm in console)
- TypeScript 7 release coverage (InfoQ `https://infoq.com/news/2026/08/typescript-7-released/`, Visual Studio Magazine RC article, search summaries) — stable Go-based compiler, programmatic API in 7.1 — MEDIUM (secondary coverage; check the Microsoft devblog announcement before pinning)
- WebGPU support (search summaries; appdevelopermagazine `https://appdevelopermagazine.com/webgpu-in-ios-26/`) — Safari 26 on iOS, Chrome Android on supported GPUs, Firefox Android not yet — MEDIUM (secondary; verify on caniuse or MDN before relying on it)
- Not verified this session: Poly Haven licence terms; Render and Railway pricing (Render fetch returned no prices); PartyKit's current ownership and maintenance status (npm page returned 403).

---
*Stack research for: browser 3D multiplayer racket-sports game*
*Researched: 2026-11-15*
