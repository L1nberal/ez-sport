# Architecture Research

**Domain:** Browser-based 3D multiplayer racket sports: a shared live 3D campus plus bot and online 1v1/2v2 badminton matches. Desktop and phone browsers.
**Researched:** 2026-11-15
**Confidence:** MEDIUM-HIGH overall.
- HIGH for the long-established patterns: fixed-timestep simulation, server authority, client-side prediction, entity interpolation, lag compensation.
- MEDIUM for library specifics. Verified against the npm registry and Colyseus 0.18 docs. Colyseus WebTransport support was not verified.
- Context7 was not available in this session (no `mcp__context7__*` tools, `ctx7` not installed). Library facts come from official docs fetched directly, WebSearch snippets, and npm registry queries.

## Summary for the Roadmap

1. **One pure-TypeScript simulation package shared by browser and server.** It contains avatar movement, the rally-sport core, sport rules, and bot controllers. It has no Three.js and no DOM imports. The same `step` function drives the bot match in the browser, the online match on the server, and client prediction.
2. **Two hosts, one contract.** A bot match runs the match authority in-browser behind a `LocalTransport`. An online match runs the same authority inside a Colyseus `MatchRoom`. Renderer and UI consume the same snapshot and event stream in both cases.
3. **Netcode is per traffic class, not one model.** The shuttle is event-driven and replayed deterministically, not streamed. Your own avatar is predicted. Remote players are interpolated. Campus presence is low-rate and low-stakes.
4. **Build the campus presence channel before the online match.** It proves transport, hosting and interpolation at low risk. The online match is the highest-risk netcode work and should come after.
5. **Keep Colyseus imports out of game logic.** They belong only in `client/src/net/` and `server/src/rooms/`, so the netcode layer can be replaced.
6. **Guest identity is a real interface from day one.** The simulation uses slots (0–3) and never sees account or guest IDs. Persistence goes through a `ProfileRepository`.

---

## Standard Architecture

### System Overview

```
 BROWSER (static build on CDN)                              NODE GAME SERVER (persistent process)
 ┌──────────────────────────────────────────────┐          ┌───────────────────────────────────────────┐
 │ UI overlay (DOM: menus, HUD, modals, toasts) │          │ CampusRoom (sharded presence)             │
 │          ▲ typed view-model / events         │          │   validates avatar updates, interest mgmt │
 │ SceneManager                                 │          │                                           │
 │   CampusScene ──┐   ArenaScene  MatchScene   │   WS     │ MatchRoom (one per online match)          │
 │                 │                            │◄────────►│   MatchAuthority  (shared sim, 60 Hz)     │
 │ Engine loop: fixed sim tick + rAF render     │          │   input queue, hit resolution, rewind     │
 │   InputManager ─► InputFrame per tick        │          │   bot controllers fill empty seats        │
 │   Prediction (own avatar)                    │          │                                           │
 │   Interpolation (remote avatars, shuttle)    │          │ Room listing, reconnection grace          │
 │   NetClient (transport adapter)              │          └───────────────────────────────────────────┘
 │ AssetManager · GuestProfileStore             │                       uses the same code
 └──────────────────────────────────────────────┘          ┌───────────────────────────────────────────┐
  Bot match: MatchAuthority runs in-browser              │ packages/shared  (pure TS, no DOM/Three)  │
  through LocalTransport. No server needed.              │ movement · sport core · sports · bots     │
                                                         └───────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation | Lives in |
|-----------|----------------|------------------------|----------|
| Engine | Owns the rAF loop, fixed-step accumulator, clock, pause on hidden tab | Small class; one loop for the whole app | `client/src/engine/` |
| SceneManager | Enter/exit/dispose lifecycle for Campus, Arena, Match scenes; transitions | State machine; each scene owns and disposes its Three objects | `client/src/engine/`, `client/src/scenes/` |
| InputManager | Turns keyboard, pointer (mouse and touch) and virtual joystick into one `InputFrame` per sim tick. Resolves camera-relative move to world space here, once | Pointer Events plus key state; `sampleForTick()` | `client/src/input/` |
| Shared movement | Avatar walk, jump, collision, world bounds. Used by campus local play, match prediction, and server-side validation | Pure functions over plain objects | `packages/shared/sim/movement/` |
| Sport core | Generic rally-sport step: court, net, projectile, racket contact | Pure functions; sport-agnostic | `packages/shared/sim/core/` |
| Sport definitions | Badminton constants, shuttle drag model, scoring and serve rules. Later: pickleball kitchen and two-bounce, table tennis spin ball | Data plus rule modules implementing an interface | `packages/shared/sim/sports/<sport>/` |
| Bot controllers | Map an observation to an `InputFrame`. Difficulty = reaction delay, aim noise, positioning | Finite-state machine per role; no ML in v1 | `packages/shared/bots/` |
| MatchSession (client) | Common interface. Two implementations: `BotMatchSession` (local authority) and `OnlineMatchSession` (Colyseus). Renderer never knows which | Interface with `submitInput`, `onSnapshot`, `onEvent` | `client/src/scenes/match/`, `client/src/net/` |
| NetClient | Transport adapter. Connect, reconnect, send, receive. Only place Colyseus types appear on the client | Adapter over `@colyseus/sdk` | `client/src/net/` |
| Prediction and interpolation | Predict own avatar (and own swing animation). Interpolate remote avatars and the shuttle with a small render delay | Colyseus `predict` API or hand-rolled. Decide in a spike (see Gaps) | `client/src/net/` |
| CampusRoom | Accepts avatar updates at 10–15 Hz, clamps speed and bounds, relays to players in interest range. Sharded by capacity | Colyseus room with Schema state and StateView (0.16+) | `server/src/rooms/campus/` |
| MatchRoom | Owns one `MatchAuthority`. Queues inputs by seq, steps at 60 Hz, resolves hits with lag compensation, runs bots for empty seats, emits snapshots and events | Colyseus room (0.18+ netcode) wrapping the shared authority | `server/src/rooms/match/` |
| MatchAuthority | The match simulation state machine. Same class runs in browser and server | Pure TS, no Schema, no sockets | `packages/shared/sim/` |
| World builders | Build campus, landmarks, arena and environment presets (day, sunset, night). Stateless builders that return groups | Functions returning `THREE.Group`, plus a preset table | `client/src/world/` |
| AssetManager | Loads glTF, textures and audio per scene from a manifest. Caches, reports progress, disposes on scene exit. Holds the licence record for each asset | Loader wrapper; manifest JSON | `client/src/assets/` |
| UI layer | DOM overlay: menus, HUD, minimap, modals, toasts, i18n strings (vi first). Reads a typed store and sends intents. Never touches Three objects | Vanilla TS components or a small UI library; no inline `onclick` | `client/src/ui/` |
| ProfileRepository | Guest profile (nickname, appearance, coins, settings). `LocalProfileRepository` now; `RemoteProfileRepository` later | Interface plus localStorage implementation with schema version | `client/src/profile/` |

---

## Recommended Project Structure

```
ez-sport/
├── original-code/                  # untouched reference (per PROJECT.md)
├── packages/
│   ├── shared/                     # pure TypeScript; runs in browser AND Node
│   │   ├── sim/
│   │   │   ├── movement/           # avatar walk/jump/collision/bounds
│   │   │   ├── core/               # rally-sport step: court, net, projectile, contact
│   │   │   └── sports/
│   │   │       ├── badminton/      # constants, shuttle drag, rules (rally to 21), serve
│   │   │       ├── pickleball/     # later: kitchen, two-bounce
│   │   │       └── tabletennis/    # later: spin ball model
│   │   ├── bots/                   # Controller implementations, difficulty profiles
│   │   ├── protocol/               # message names, InputFrame, snapshot/event types, version
│   │   └── ids.ts                  # slots 0..3, sides, arena/sport ids. No account types here
│   ├── client/
│   │   ├── src/
│   │   │   ├── engine/             # loop, clock, SceneManager
│   │   │   ├── input/              # keyboard, pointer, touch joystick -> InputFrame
│   │   │   ├── scenes/
│   │   │   │   ├── campus/
│   │   │   │   ├── arena/          # lobby modal state, room list
│   │   │   │   └── match/          # BotMatchSession, OnlineMatchSession, match view
│   │   │   ├── world/              # campus builders, landmarks, presets, props (instanced)
│   │   │   ├── net/                # NetClient, prediction, interpolation (Colyseus lives here)
│   │   │   ├── assets/             # manifest, loaders, caches
│   │   │   ├── ui/                 # overlay components, i18n (vi)
│   │   │   ├── profile/            # ProfileRepository, LocalProfileRepository
│   │   │   └── config/             # quality tiers, arena registry, feature flags
│   │   └── public/assets/          # glTF/KTX2 files + manifest.json (with licences)
│   └── server/
│       └── src/
│           ├── rooms/campus/       # CampusRoom, sharding, interest management
│           ├── rooms/match/        # MatchRoom wrapping MatchAuthority
│           └── index.ts            # HTTP + WS, health endpoint, room listing
├── package.json                    # npm workspaces
└── tsconfig.base.json              # shared compiler settings across packages
```

### Structure Rationale

- **`packages/shared/`** is the most important boundary. Anything the browser and server both need to agree on (movement, match rules, bots, message types) lives here with no engine or network imports. This is what makes "same step function on both sides" enforceable, not just a convention.
- **`client/src/net/` and `server/src/rooms/`** are the only places that import Colyseus. Swapping transport or netcode later touches these folders and nothing in `scenes/` or `world/`.
- **`scenes/` by context, not by sport.** Arena and match scenes take a `SportDefinition` as data. Adding pickleball should mean adding a folder under `shared/sim/sports/` and an arena registry entry, not a new scene.
- **`world/` builders are stateless.** They return groups; scenes own lifetime. This keeps the prototype's `build*` idea without its global-scene coupling.
- **`profile/` isolated from the game.** Guest-now and account-later differ only in the repository implementation.

Monorepo with npm workspaces is the lightest setup that gives shared TypeScript types and one sim package consumed by both client and server. TypeScript is worth it here because the shared package crosses the browser-server boundary.

---

## Architectural Patterns

### Pattern 1: Fixed-timestep simulation with rendering at display rate

**What:** Advance simulation in fixed ticks (60 Hz) from an accumulator. Render once per rAF, blending between the previous and current simulation state using the leftover fraction. Clamp the frame delta to avoid the spiral of death after a tab switch. This is the Glenn Fiedler pattern.

**When to use:** Always for the campus and match. The prototype's fixed `dt = 0.016` is the defect this fixes: game speed doubles on 120 Hz displays.

**Trade-offs:** Requires keeping previous and current state for render interpolation. Costs one tick of latency for local-only logic if you render "current" instead of blending. For a game where timing matters, the blending is worth it.

```ts
const TICK = 1 / 60;      // same constant on client and server (shared/)
const MAX_FRAME = 0.25;   // clamp so a backgrounded tab cannot spiral
let acc = 0;
let last = performance.now();

function frame(now: number) {
  acc += Math.min((now - last) / 1000, MAX_FRAME);
  last = now;
  while (acc >= TICK) {
    scene.fixedUpdate(TICK, inputs.sampleForTick()); // one InputFrame per tick
    acc -= TICK;
  }
  scene.render(acc / TICK);                          // alpha for interpolation
  requestAnimationFrame(frame);
}
```

### Pattern 2: One simulation, two hosts

**What:** `MatchAuthority` is a pure class with `step(state, inputsBySlot, dt)`. In a bot match the browser hosts it and feeds it through `LocalTransport`. In an online match `MatchRoom` hosts it. The renderer and UI consume `MatchSnapshot` and `MatchEvent` values and cannot tell the difference.

**When to use:** From the first match implementation. Building bot match first, as its own code path, and then rewriting for online, is the most expensive mistake available here.

**Trade-offs:** Bot code and the authority ship to the browser, so the bot match is not cheat-proof. That is acceptable because it has no competitive stakes, and it means bot play works even when the server is down.

**Constraint:** The authority must not depend on Colyseus Schema classes. Keep sim state as plain objects, and map to Schema only at the room boundary for broadcast. This keeps the sim runnable in Node tests and in the browser.

```ts
// packages/shared/sim — the one contract both hosts call
export interface MatchAuthority {
  step(inputs: InputBySlot, dt: number): void;        // deterministic: same inputs -> same state
  snapshot(): MatchSnapshot;                          // plain data, safe to send or render
  drainEvents(): MatchEvent[];                        // serve, hit, bounce, point, fault
}
```

### Pattern 3: Input as per-tick intent frames

**What:** Input is sampled once per sim tick into a flat `InputFrame` with a monotonic `seq`. The sim sees world-space intent, never keys, pointers or camera angles. The `seq` lets the server acknowledge what it processed, which drives reconciliation.

**When to use:** Always. It makes bots, keyboard, mouse and touch interchangeable. It also fixes the prototype's click-to-run steering bug by design: camera yaw is applied once, in the input layer, before the sim.

**Trade-offs:** Each input is a small payload sent every tick, which costs bandwidth. It is still small (about 30 bytes). Keep it flat, because Colyseus's prediction contract requires flat primitives in the input.

```ts
type InputFrame = {
  seq: number;        // client-monotonic; server acks processed seq
  moveX: number;      // world-space, already camera-resolved on the client
  moveZ: number;
  jump: boolean;
  swingKind: number;  // 0 none, 1 clear, 2 drop, 3 smash, 4 drive
  aimX: number;
  aimZ: number;
  power: number;      // 0..1
};
```

### Pattern 4: Sport as data plus rule modules

**What:** Each sport is a `SportDefinition` that the generic core is parameterised by. Arenas reference a sport id.

```ts
type SportDefinition = {
  id: 'badminton' | 'pickleball' | 'tabletennis';
  slotsPerSide: 1 | 2;          // singles or doubles
  court: CourtGeometry;
  projectile: ProjectileModel;  // shuttle drag (badminton) vs ball bounce + spin (later)
  rules: RuleSet;               // scoring, serve, faults (kitchen, two-bounce later)
  strokes: StrokeSet;           // clear / drop / smash / drive
  bot: BotProfile;              // default difficulty and role behaviour
};
```

**When to use:** From the first sport. Only badminton's implementation is needed now, but the interface must not be shaped around shuttle drag. Table tennis spin and pickleball two-bounce are the cases that would break a badminton-only shape.

**Trade-offs:** Some abstraction cost early, and the risk of guessing wrong about the next sport's needs. Mitigate by keeping `ProjectileModel` and `RuleSet` narrow and reviewing them when pickleball starts.

### Pattern 5: Identity separate from simulation

**What:** The server maps `sessionId` (ephemeral, per connection) to a `PlayerIdentity` (persistent) and to a `slot` (in a match). The sim knows only slots.

```ts
type PlayerIdentity =
  | { kind: 'guest'; guestId: string }      // now: UUID created once, stored in localStorage
  | { kind: 'account'; accountId: string }; // later: issued at sign-in; guestId is the migration key
```

**When to use:** Now, because it is cheap and it is the only way accounts can be added without rewriting the match code.

**Trade-offs:** One extra mapping at the room boundary. Worth it.

### Pattern 6: Scenes own GPU lifetime; the renderer and asset cache are global

**What:** Each scene has `enter`, `update`, `render`, `exit`, and `dispose`. `exit` releases geometries, materials and textures that the scene created. The single `WebGLRenderer`, post-processing chain and asset cache are app-wide.

**When to use:** Campus to arena to match to back. Do not create a new renderer per scene.

**Trade-offs:** Disposal is manual, and leaks are easy. Track resources per scene from the start and add a dev-only check for leftover draw-call or geometry counts.

---

## Netcode Model

Use one model per traffic class. Do not use one netcode model for everything.

| Traffic | Stakes | Model | Rate | Notes |
|---------|--------|-------|------|-------|
| Campus avatar presence (position, yaw, animation state, appearance) | Low | Client sends. Server clamps speed and bounds, relays only to players in interest range. Remote avatars interpolated with about 150 ms delay. No rollback. | Send 10–15 Hz | A cheating client can only teleport within the speed cap, which is harmless on a campus. |
| Online match: own avatar movement | High (feel) | Client prediction with the shared movement function. Server authoritative at 60 Hz. On ack, adopt server state and replay unacked inputs. | Sim 60 Hz, one input per tick | Colyseus docs require input rate = fixed-step rate = server tick. |
| Online match: remote players | Medium | Snapshot interpolation with about 100 ms delay. No prediction. | Patch 30–60 Hz | Colyseus default patch interval is 50 ms. Tune with measurements. |
| Hit resolution (swing vs shuttle) | High (fairness) | Server authority with lag compensation. The swing carries the client's tick. The server rewinds the shuttle to that tick, bounded by a window of about 200 ms, and tests a swept segment against the racket. Returns a hit event. | Per swing | A swept test prevents fast shuttles tunnelling through a point test. |
| Shuttle flight | High (visual) | Event-driven. The hit event carries `(tick, pos, vel)`. Every host integrates the same drag model from that tick and fast-forwards to now. Server sends a correction only when divergence exceeds a threshold. | Per hit, not a stream | Avoids sending a fast-moving object at 20 Hz, where it would visibly jump. |
| Optional: own shuttle preview | Medium | Client shows the predicted shuttle after its own hit, and reconciles if the server says it was a miss. | Per hit | Nice-to-have. Add only if hit feel needs it. |
| Score, serve, rally state | High | Reliable, ordered server events | Per event | Separate from the snapshot stream. |

**Why not lockstep for online matches:** Lockstep requires every client to run the same simulation bit-for-bit. Cross-browser floating-point and trig differences break it, and it needs input delay that hurts shuttle timing. A disconnect or a backgrounded phone stalls every other player. Server authority with prediction tolerates drift, since the server corrects it.

**Determinism scope:** Strict bit-for-bit determinism is needed only where the client re-simulates: own-avatar prediction and shuttle replay. Elsewhere, server snapshots correct small differences, so strict determinism is a means, not an end. In the shared sim:
- Use only `+ - * /` and `Math.sqrt` on authoritative and replayed paths. These are IEEE-754 and reproducible. Avoid `Math.sin`, `Math.cos` and `Math.random` there. Use lookup tables or a seeded RNG.
- Iterate in fixed order, never over unordered maps.
- Do not use a physics engine for the match in v1. The shuttle is a drag-plus-gravity integrator and court bounds are planes, which is simple enough to own. If a physics engine is later needed, the Rapier docs state that the standard `@dimforge/rapier*` npm packages are only locally deterministic, and the `-deterministic` builds are the cross-platform option, at a speed cost. Verify the exact package and version before adopting.

**Latency handling (architecture level, details in the netcode phase):**
- Clock sync: the client estimates server tick offset from the join handshake and the input ack.
- Jitter buffer: interpolation delay absorbs jitter. Size it per connection, not globally.
- Packet loss: WebSocket runs over TCP, so one lost packet stalls the stream behind it (head-of-line blocking). WebTransport over HTTP/3 avoids this for datagrams. I did not confirm Colyseus WebTransport support, so keep WebSocket as the baseline behind the `NetClient` adapter.
- Reconnection: grace period (Colyseus `allowReconnection`) for mobile tab-switches and network changes. Define the match behaviour during a grace period (pause, or the bot takes the seat) in the netcode phase.
- Visibility: when the tab is hidden, rAF stops and the sim pauses. Online, the server keeps stepping, so a backgrounded player must be handled by the grace rule above.

---

## Data Flow

### Flow 1: Campus presence (online)

```
Keyboard / touch ─► InputManager ─► InputFrame (per tick) ─► local movement (shared) ─► render
                                                      │
                                                      └─► avatar state at 10–15 Hz ─► CampusRoom
                                                                                          │ clamp speed + bounds
                                                                                          │ interest range filter
                                                                                          ▼
Remote avatars ◄── interpolate (~150 ms delay) ◄── avatar state for nearby players ◄──────┘
```

### Flow 2: Bot match (offline, no server)

```
InputManager ─► InputFrame (human seat) ──┐
BotController ─► InputFrame (bot seats) ──┴─► MatchAuthority.step (in-browser, 60 Hz)
                                                    │
                                                    ├─► MatchSnapshot ─► renderer (interpolated, same path as online)
                                                    └─► MatchEvent ─► UI (score, toasts) and audio
```

### Flow 3: Online match (server authority)

```
Client
  InputManager ─► InputFrame(seq) ─► predict own avatar (shared movement, local)
       │                              ─► NetClient.send(InputFrame)
       │
       ▼
MatchRoom (server)
  input queue by seq ─► MatchAuthority.step (60 Hz), bots fill empty seats
  swing event ─► rewind shuttle to swing tick (<= ~200 ms) ─► swept test ─► hit event
  patch (state) + ack(seq) ─────────────────────────────────────────────┐
  events (hit, bounce, point, serve) ──────────────────────────────────┐│
                                                                       ││
Client                                                                 ▼▼
  ack(seq): adopt authoritative own-avatar state, replay unacked inputs
  remote players: interpolate ~100 ms behind
  shuttle: integrate from hit event (tick, pos, vel); correct on large divergence
  events: drive score, UI, audio
```

### Flow 4: Profile

```
GuestProfileStore (localStorage, schemaVersion) ─► nickname + appearance ─► join options ─► server sanitises
Coins and buffs: local only in guest mode. Not authoritative. No online economy until accounts exist.
```

---

## Scene Lifecycle and Switching

Scenes: `Boot → Loading → Campus ⇄ Arena (lobby modal, mostly UI) → Match (bot | online) → Result → Campus`.

- **Campus to Arena to Match transitions.** The arena scene is a view over the campus, not a new world. Entering the match swaps the world scene for the court scene. Cross-fade with an overlay.
- **Preloading.** While the player is in the Arena lobby, prefetch the badminton court and racket assets. The Match scene should not start a download on enter.
- **Campus state on leave.** Leaving the campus for an online match leaves the campus room too (frees a seat). On return, rejoin a shard and resync. Do not keep a campus socket open during a match.
- **Offline fallback.** If the server is unreachable, the campus still loads with no remote avatars, and bot matches still run. Online UI shows "offline". This keeps the core value (the world) alive when hosting has a bad day.

---

## Asset Loading

- **Manifest per scene and sport**, in `public/assets/manifest.json`. Each entry records `source`, `author`, `licence` (expect CC0), `sourceUrl`, and `sha`. The licence record is a requirement from PROJECT.md, so the manifest is the place to enforce it (a build-time check that every asset has a licence entry).
- **Formats:** glTF with compressed geometry (Draco or meshopt) and KTX2 textures. Procedural canvas textures from the prototype become build-time or lazy generators, not per-load.
- **Loader stages:** campus shell (procedural, instant) first, then landmarks (Cầu Rồng, Sun Wheel) and characters, then arena and racket assets during lobby preload.
- **Props:** instanced meshes for trees, lamps, street furniture, and cars. This is the main draw-call control on phones.
- **Quality tiers** (config): pixel ratio cap, shadow map size, bloom on or off, particle counts, cars and water detail. Pick a tier from device signals at boot and let the user override in settings. Architecture requirement: every tier-dependent value is read from one config object, not scattered.
- **Mobile hygiene:** no per-frame allocation in the loop (reuse vectors and matrices), since GC pauses are visible as stutter on phones.

---

## Input Abstraction

- Use Pointer Events for mouse and touch, not separate mouse and touch handlers.
- Three input sources map to one `InputFrame`:
  - Keyboard: WASD or arrows, Space to jump, keys for stroke types.
  - Pointer: drag on empty space to orbit the camera. Click or tap on the minimap or a world label becomes a click-to-move intent. Click-to-move is a source that writes the same move vector, so it cannot override keyboard state in a stuck way.
  - Touch: virtual joystick on the left, stroke buttons on the right, drag-to-orbit in the remaining area.
- Camera-relative to world-space conversion happens once, in InputManager, using the camera yaw at sample time.
- Stroke input: map a button press plus a short timing or swipe to `swingKind` and `aim`. The stroke-to-shuttle contact window is a sim parameter, not an input parameter.

---

## Bot AI Architecture

- **Interface:** `Controller.decide(observation, tick) -> InputFrame`. Bots are inputs to the authority, not special cases in it. This is the reason bot matches and online matches share code.
- **Observation:** the same snapshot a human sees, optionally delayed by the difficulty's reaction time. This keeps bots fair and makes them testable headless.
- **Model (v1):** finite-state machine per role: ready, track shuttle, choose stroke, move to target zone, swing. Difficulty is reaction delay, aim noise, and positioning quality. No learned model in v1.
- **Doubles:** a simple partner split (near and far zones, plus a rule for who takes a shuttle inside a contested zone). Expect this to need tuning, not a new architecture.
- **Where bots run:** in the browser for a bot match, on the server for empty seats in an online match. The same code in both places.

---

## Scalability Considerations

Estimates, not measurements. Validate with load tests before committing numbers.

| Concern | Small (tens of concurrent players) | Medium (hundreds) | Large (thousands) |
|---------|------------------------------------|-------------------|-------------------|
| Campus presence fan-out | One campus room is fine | Shard campus rooms by capacity, about 50–80 avatars each, and filter by interest range | Multiple processes with sticky routing for rooms; shard by region if needed |
| Campus bandwidth (estimate) | Not a concern | Assume about 40 bytes per avatar update at 15 Hz. Without interest filtering, a client seeing 50 avatars receives about 30 KB/s, which is too much on mobile. With a 12-avatar interest range, about 7 KB/s | Same, plus a per-client update budget |
| Match rooms | Each 4-player match is cheap; a 60 Hz sim for 4 players is negligible CPU | Many small rooms in one process; watch event-loop lag | Distribute rooms across processes |
| Process count | One Node process | One Node process, with headroom. Colyseus FAQ quotes roughly 1,000–2,000 concurrent connections on 1 vCPU / 1 GB for simple games. Large state supports fewer | Multiple processes. Colyseus warns that a misconfigured multi-process setup causes "seat reservation expired" errors. Follow its scalability guide |
| Static assets | CDN | CDN | CDN |

**First bottleneck:** campus outbound bandwidth per client, because presence fan-out grows with players in a shard. Fix with interest management and sharding before adding servers.
**Second bottleneck:** process count and load balancing for WebSocket sessions, which requires sticky routing once there is more than one process.
**Hosting implication:** the game server is a long-running Node process with WebSockets. It cannot run on serverless functions. The static client can run on a CDN, separately.

---

## Anti-Patterns

### Anti-Pattern 1: Global state plus `build*` functions adding to one scene
**What people do:** Keep one `GAME_STATE` and let every `build*` function add meshes to a single scene (the prototype).
**Why it's wrong:** Scene switching, disposal and testing all become impossible. Adding a match means touching everything.
**Do this instead:** Scene lifecycle objects that own their groups, with domain state in separate stores (profile, world, match, UI).

### Anti-Pattern 2: Simulation coupled to rendering or wall-clock time
**What people do:** Advance gameplay by the rAF `dt`, or read mesh positions as the source of truth. The prototype's fixed `dt` and click-to-run camera bug are both symptoms.
**Why it's wrong:** Speed depends on display rate. Simulation can't run headless, can't run on the server, and can't be tested.
**Do this instead:** Pattern 1 (fixed tick) and a sim that reads only its own state and the InputFrame.

### Anti-Pattern 3: Separate code paths for bot match and online match
**What people do:** Write a local bot match first, then write a different online match.
**Why it's wrong:** Two sim implementations drift. Every rule and bug fix must be done twice, and the netcode is bolted on at the end.
**Do this instead:** One `MatchAuthority` (Pattern 2), hosted locally or on the server.

### Anti-Pattern 4: Lockstep netcode for online matches
**What people do:** Exchange only inputs and rely on every client computing identical state.
**Why it's wrong:** Floating-point drift desyncs. Input delay hurts shuttle timing. One stalled client freezes all.
**Do this instead:** Server authority with prediction for own avatar, interpolation for others, and event-driven shuttle replay.

### Anti-Pattern 5: Streaming the shuttle position at patch rate
**What people do:** Send the shuttle's position in every patch and interpolate.
**Why it's wrong:** A smash at 50 ms patch intervals jumps across the court. Interpolation adds delay that makes hits look late.
**Do this instead:** Send the hit event with tick, position and velocity. Integrate the same drag model on each host.

### Anti-Pattern 6: Interpolating your own avatar
**What people do:** Interpolate every entity, including self, for simplicity.
**Why it's wrong:** Adds the interpolation delay (about 100 ms) to your own movement and makes the game feel laggy.
**Do this instead:** Predict self. Interpolate others only.

### Anti-Pattern 7: HUD and menus as Three.js meshes or sprites
**What people do:** Build HUD elements in the 3D scene.
**Why it's wrong:** Text is hard to make crisp and accessible, i18n is awkward, and layout is painful on phones.
**Do this instead:** DOM overlay for all UI. Name tags above characters use CSS2D or sprites, and that is a single bounded decision.

### Anti-Pattern 8: Sim or storage shaped around accounts, or unversioned storage
**What people do:** Use `userId` in match state, or write localStorage with no schema version.
**Why it's wrong:** Accounts then require rewriting the match, and storage migrations become guesswork.
**Do this instead:** Slots in the sim, `PlayerIdentity` at the room boundary, and `schemaVersion` on every stored profile with a migration step.

### Anti-Pattern 9: Inline `onclick` handlers and global DOM access
**What people do:** Keep the prototype's `onclick="..."` strings and global functions.
**Why it's wrong:** Untestable, leaks globals, and blocks a clean i18n and component structure.
**Do this instead:** Event handlers bound in components, and intents sent through a typed store or events.

---

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| Game server (Colyseus 0.18+) | WebSocket over TLS (wss). Client uses `@colyseus/sdk` (npm 0.18.10 at time of research). Client and server must match major and minor versions | Keep Colyseus imports in `client/src/net/` and `server/src/rooms/` only. Pin versions together |
| Static hosting and CDN | Static build (Vite output) with long-cache hashed asset URLs | Separate from the game server. Hosting provider not yet chosen |
| Asset sources | CC0 model and texture libraries (for example Poly Haven and Kenney; verify licence per asset) | Licence recorded in the manifest. Build check enforces it |
| Browser APIs | Pointer Events, Gamepad (not in scope), Page Visibility, localStorage, WebGL2 | Three.js current versions assume WebGL2 |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| Input ↔ scenes | `InputFrame` per tick (scenes pull from `sampleForTick()`) | Scenes never read keys, DOM or pointer events |
| Shared sim ↔ renderer | Read-only `snapshot()` and `drainEvents()` | Renderer never mutates sim state |
| Scenes ↔ UI | Typed store and events | UI never touches Three.js objects |
| MatchSession ↔ match view | Same `MatchSnapshot` and `MatchEvent` for bot and online | This is the seam that lets both modes share presentation |
| NetClient ↔ game logic | Adapter interface (`connect`, `send`, `onMessage`, `reconnect`) | Colyseus types stop at `net/` |
| MatchRoom ↔ MatchAuthority | Direct call | The room owns the authority, which owns no sockets |
| Profile ↔ game | `ProfileRepository` interface | localStorage now, API later |
| Sport definition ↔ core | `SportDefinition` data and interfaces | New sports add modules, not branches in the core |

---

## Build Order (dependencies)

Recommended order for the roadmap. Each step depends on the ones above it.

1. **Foundation.** npm workspaces, TypeScript, Vite, lint and test runner. `packages/shared` skeleton. Engine (fixed-step loop, clock, pause on hidden), SceneManager, InputManager (keyboard and pointer), AssetManager with manifest and licence check, `GuestProfileStore` with `guestId` and `schemaVersion`, UI overlay shell with vi strings.
   - Depends on: nothing.
2. **Campus port.** Campus scene, avatar controller on the shared movement module (this is where the dt and click-to-run defects go away), world bounds and colliders, camera, world builders with procedural assets, day, sunset and night presets, quality tiers, touch joystick. Run a performance spike on a mid-range phone here, before the art pass grows.
   - Depends on: 1.
3. **Badminton core (shared).** Rally-sport core, badminton shuttle and drag model, rules (rally to 21, serve, faults), `MatchAuthority`, deterministic replay tests (same inputs, same state hash), headless bot-versus-bot runs in CI.
   - Depends on: 1 (package exists). Independent of 2, so it can run in parallel.
4. **Offline match.** Bot controller (FSM), `BotMatchSession` with `LocalTransport`, arena and match scenes, match view consuming snapshots, singles, then doubles with bots filling seats. Exit back to campus.
   - Depends on: 2 and 3.
5. **Campus presence (online).** Colyseus server, CampusRoom with sharding, interest management, avatar publish at 10–15 Hz, remote avatar interpolation, `NetClient`, deployment of static client and Node server with wss, offline fallback. This is the first real test of hosting, transport and interpolation, at low stakes.
   - Depends on: 2. Can run in parallel with 4.
6. **Online match.** `MatchRoom` wrapping `MatchAuthority`, own-avatar prediction and reconciliation, remote interpolation, swing and hit protocol with lag compensation, shuttle replay from hit events, reconnection grace, bots for empty seats, a network simulator test harness (latency, jitter, loss).
   - Depends on: 3, 4 (for the match view), 5 (for server and transport).
7. **Presentation polish.** Landmarks, fireworks, customisation (hair, expressions, blinking, name tags), water and fountain animation, art passes. Largely parallel once 2 is stable, but every addition must fit the performance budget from 2.
8. **More sports.** Pickleball and table tennis as `SportDefinition`s, arena registry entries, and new projectile or rule modules. Only after 6 is stable.
9. **Accounts (later).** Implement `RemoteProfileRepository` and account identity. The interfaces already exist from step 1, which is why they are there.

**Dependency graph in brief:** 1 → (2 ∥ 3) → 4 → 6; 2 → 5 → 6; 5 can run alongside 4; 7 follows 2; 8 follows 6; 9 is independent after 1.

---

## Testing Strategy Implications

- **Sim unit tests** in Node on `packages/shared`: determinism (same inputs, same hash), rule correctness (scoring, serve, bounds), shuttle drag against known trajectories.
- **Headless bot-versus-bot** matches in CI: catches regressions in both rules and bots.
- **Network simulator:** a fake transport with configurable latency, jitter and loss, to test prediction, reconciliation and interpolation without real networks. This is the cheapest way to tune netcode.
- **Device checks:** emulated mobile profiles plus at least one real mid-range phone, since desktop passing says little about the performance budget.

---

## Open Questions and Gaps

- **Prediction implementation: Colyseus 0.18 `predict` API or hand-rolled.** The Colyseus 0.18 docs describe a predict and reconcile API, lag-compensation helpers (`rewind.lastSeenBy`), and a fixed-timestep setting. They require the step function to take flat inputs and to be the same code the server runs, which matches this design. I did not verify how well its shuttle or swept-hit handling fits. Resolve with a spike before committing in step 6.
- **Colyseus transport.** I could not confirm whether Colyseus supports WebTransport or a UDP-like transport. WebSocket is the baseline. Confirm before ruling out a transport change later.
- **Three.js version.** The prototype uses r128. npm currently reports three 0.187.0. Expect lighting and colour-management changes between those versions. Retune lights, bloom and the day, sunset and night presets during step 2. I did not verify the exact release changes against the Three.js migration guide. Do that before scoping the upgrade.
- **Hosting provider.** Not chosen (PROJECT.md). The architecture needs a persistent Node process with WebSocket support, TLS, and sticky routing for more than one process. Decide in step 5, not now.
- **Campus bandwidth and shard capacity.** Figures above are estimates from assumed message sizes and rates. Measure in step 5.
- **Patch rate for match rooms.** Colyseus default is 50 ms. Whether 60 Hz patches are worth the bandwidth for a 4-player match is a measurement question for step 6.
- **Prototype.** This research used PROJECT.md's list of defects and features. The prototype file was not read in full. Verify the migration map against the code before step 1.

---

## Sources

**Colyseus (official docs, 0.18 netcode APIs):**
- Determinism and the shared-step contract: https://docs.colyseus.io/netcode/determinism
- Client-side prediction and reconciliation (Colyseus 0.18+): https://docs.colyseus.io/netcode/client-prediction
- FAQ (patch rate default 50 ms, StateView in 0.16, capacity guidance, multi-process warnings): https://docs.colyseus.io/faq
- Version notes: prediction, lag compensation and fixed timestep are 0.18+; StateView is 0.16+. Client and server must share major and minor version.

**Networking and game loop (established references):**
- Gabriel Gambetta, Fast-Paced Multiplayer series. Part I, client-server architecture: https://www.gabrielgambetta.com/client-server-game-architecture.html
- Part II, client-side prediction and server reconciliation: https://gabrielgambetta.com/client-side-prediction-server-reconciliation.html
- Part III, entity interpolation: https://gabrielgambetta.com/entity-interpolation.html
- Part IV, lag compensation: https://gabrielgambetta.com/lag-compensation.html
- Glenn Fiedler, "Fix Your Timestep!": https://gafferongames.com/post/fix_your_timestep/

**Physics determinism:**
- Rapier JavaScript determinism guide (standard packages locally deterministic only; `-deterministic` builds for cross-platform): https://rapier.rs/docs/user_guides/javascript/determinism

**Transport:**
- IETF WebTransport overview draft (QUIC streams, datagrams, head-of-line behaviour versus TCP-based WebSocket): https://www.ietf.org/archive/id/draft-ietf-webtrans-overview-11.html

**Package versions (npm registry, queried 2026-11-15):**
- `colyseus` 0.18.12, `@colyseus/sdk` 0.18.10, `@colyseus/core` 0.18.28
- `three` 0.187.0
- `vite` 8.3.8

---
*Architecture research for: browser 3D multiplayer racket sports (campus lobby, bot and online badminton)*
*Researched: 2026-11-15*
