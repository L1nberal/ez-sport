# Pitfalls Research

**Domain:** Public browser-based 3D racket-sports game (Three.js, shared live campus, cầu lông vs bot and online 1v1/2v2, desktop and phones, free/CC0 assets, guest play, Vietnamese UI)
**Researched:** 2026-11-15
**Confidence:** MEDIUM overall

**How confidence is marked.** Each pitfall carries a basis tag:
- `[SOURCED]` a primary or official source, or several agreeing sources, was seen during this research.
- `[FORUM]` only forum threads, WebKit bug reports or practitioner blogs support it. Treat as a hypothesis to test on real devices.
- `[TRAINING]` from background knowledge, not re-checked in this run. Verify during the phase that owns it.

**Phase names used below** are proposals for the roadmapper, not decisions:
- **P0** Foundation (modular project, build, CI, loop, asset pipeline, licence manifest, visual baseline)
- **P1** Campus look and mobile performance
- **P2** Input and mobile UX
- **P3** Match core vs bot (court, shuttle, racket, scoring)
- **P4** Bot AI (singles first, then doubles)
- **P5** Shared live campus (presence, avatars, rooms)
- **P6** Online match netcode (1v1, 2v2, reconnect)
- **P7** Public deployment and operations

---

## Critical Pitfalls

These cause rewrites, unplayable matches, or legal exposure if missed.

### Pitfall 1: Shuttle tunnels through the racket and the net at smash speed

**What goes wrong:** A smash moves the shuttle a long way per tick. At a 60 Hz sim with a shuttle at roughly 80 m/s (smash speeds are commonly cited around 300 km/h; verify before tuning), it travels about 1.3 m per tick. The racket face and net cords are a few centimetres thick. An end-of-step overlap test misses the racket and the shuttle passes through, or it crosses the net without touching the cord.

**Why it happens:** Developers test positions only at the end of each step, which feels fine at slow rallies. Speed spikes, a dropped frame, or a high `dt` make the gap bigger, so bugs appear only on hard shots.

**How to avoid:**
- Run a swept test every tick: shuttle segment (previous position to current) against the racket face (a disc or capsule swept over the swing arc) and against the net (a thin segment or capsule at net height).
- Or substep the shuttle so the maximum travel per substep stays under roughly the racket's and the net's thickness plus the shuttle radius.
- Do not rely on a generic engine's CCD for the shuttle. Rapier CCD is opt-in per body and costs step time; if you use Rapier, enable it on the shuttle only and verify the JS API against rapier.rs docs. The shuttle is a single body with custom drag, so owning its integrator and the swept tests is usually simpler and more predictable.
- Sample the racket's swing path per substep, not per frame. A fast swing can otherwise skip the contact window.

**Warning signs:** Fast smashes pass through the racket. Net-cord shots appear on the far side. Hit rate changes when the browser tab runs at 120 Hz versus 60 Hz. Hits register more often at low swing speed than at high swing speed.

**Phase to address:** P3 (design the test); re-verify in P6 with the authoritative tick rate.

**Basis:** `[TRAINING]` for the numbers; the principle is standard in game physics.

---

### Pitfall 2: Using engine linear damping as shuttle drag, so the shuttle feels wrong

**What goes wrong:** Shuttle flight is dominated by drag that behaves roughly quadratically in speed: `F = ½ ρ Cd A |v| v`. Measured drag coefficients cluster around 0.5 to 0.65 and vary with speed, and the trajectory bends steeply down. A linear damping term (engine `linearDamping`, or `v *= 0.98` per frame) gives a shuttle that either floats too long or dies too fast, and the difference changes with speed. Clears land at the wrong distance and drops do not dive.

**Why it happens:** Linear damping is one line and "heavy drag" is the design brief. The team tunes a scalar until the first clear looks okay, then discovers that a smash and a drop feel inconsistent.

**How to avoid:**
- Implement quadratic drag explicitly in the sim, with `ρ ≈ 1.2 kg/m³`, a `Cd` of about 0.5 to 0.65 as a tuning range, and a cross-section from the shuttle skirt diameter (about 6.5 cm; `[TRAINING]`).
- Tune the single ratio `Cd·A/m` and gravity, not the damping coefficient. Expose them as constants in one file.
- Build a headless harness that fires clears, drops and smashes from fixed positions and logs landing distance and time. Calibrate to the court: 13.40 m long; the back line is the target for a full-power clear.
- Compare against published flight data for sanity, not for exact match. Game feel matters more than physical accuracy.

**Warning signs:** Clears from the same spot land at different distances after a refactor. Drops do not get steep. Speed in the first frame of a hit differs from the value the physics expects.

**Phase to address:** P3.

**Basis:** `[SOURCED]` for drag magnitude and quadratic form (ICME09 study and related wind-tunnel literature); `[TRAINING]` for ρ, skirt diameter and court dimensions.

---

### Pitfall 3: Frame-coupled simulation, the 0.016 fixed `dt`, and the spiral of death

**What goes wrong:** The prototype uses a fixed `dt` of 0.016. On a 120 Hz display the game runs twice as fast (documented prototype defect). A naive "fix" that uses the raw frame delta makes physics depend on frame rate, and netcode then desyncs between client and server. A tab switch or a slow phone that hands back a huge delta makes the loop try to catch up and freeze completely (spiral of death).

**Why it happens:** `requestAnimationFrame` looks like the game clock. Nobody tests on 120 Hz or after backgrounding the tab.

**How to avoid:**
- Separate simulation from rendering. Use a fixed sim step (for example 60 Hz) with an accumulator. Clamp the per-frame delta (for example to 0.1 to 0.25 s) and discard the excess, so one long frame does not replay seconds of simulation.
- Interpolate render state between the last two sim states using the leftover accumulator fraction. Without interpolation, motion looks stuttery on 60 Hz displays.
- On `visibilitychange` to hidden, pause the match sim and reset the accumulator on return.
- Use the same sim step constant on client and server for match physics. Do not use `Date.now()` or wall-clock time inside the sim.
- Camera, UI animation and campus ambience can stay on render delta; they do not have to match the sim.

**Warning signs:** The timer or shuttle speed differs between a 60 Hz laptop and a 120 Hz phone. Returning to a backgrounded tab triggers a burst of simulation. Snapshot positions drift from the server by a constant amount.

**Phase to address:** P0 (loop design); verified in P3 and P6.

**Basis:** `[SOURCED]` for the accumulator and interpolation approach (Gaffer "Fix Your Timestep"); the rest `[TRAINING]`.

---

### Pitfall 4: Client-authoritative hits and positions in online play

**What goes wrong:** The easy online design lets each client simulate its own hits and sends "I hit the shuttle at this velocity" to the other side. Cheaters send perfect smashes, teleport their avatar into position, or swing without a cooldown. Honest players see desyncs where the shuttle is in different places on each screen.

**Why it happens:** Authority feels like it costs latency. Teams avoid it until netcode is already built around client trust, which is very hard to change later.

**How to avoid:**
- Make the server the only owner of the shuttle and of scoring. Clients send inputs (move intent, swing started with a timestamp and swing parameters), never shuttle positions or scores.
- Validate every swing on the server: swing speed and aim within limits, cooldown respected, racket reach from the server's view of the avatar, and the hit inside the allowed timing window.
- Rate-limit inputs per connection and drop messages that exceed the budget.
- Use server tick numbers for ordering. Never accept client time as sim time.
- Keep the client's shuttle visual driven by server snapshots, with a short interpolation buffer and a predicted extrapolation for short gaps.

**Warning signs:** Any online code path where the shuttle's position is written from a client message. A debug build that accepts unbounded swing speed. Scores that differ between two browser tabs in the same match.

**Phase to address:** P6 (decide in P3 to keep the match sim pure and deterministic enough to run on the server).

**Basis:** `[SOURCED]` for the server-authoritative model (Gambetta, "Client-Server Game Architecture"); cheating-specific checks `[TRAINING]`.

---

### Pitfall 5: Projectile hits, lag compensation and the high-ping player

**What goes wrong:** Valve-style lag compensation rewinds other players' hitboxes to the shooter's view, which works for hitscan. Projectiles are different: the shuttle is a moving body, not an instant ray. Valve's own documentation notes that prediction and lag compensation work for hitscan but not for projectiles, and TF2 resorted to spawning projectiles offset in time. For a shuttle with 100 ms of extra delay, the player sees the swing contact late and the server can reject a clean-looking hit, which reads as "the game ignored my swing".

**Why it happens:** Teams copy "lag compensation" as a general fix. Then the swing and the shuttle disagree.

**How to avoid:**
- Rewind only the hitter's racket and avatar pose to the time the player swung, bounded to a fixed maximum (for example 150 to 200 ms). Do not rewind the shuttle.
- Resolve the contact on the server at the authoritative tick. Send a "hit happened" event with the shuttle's launch state and tick number, so the client can start the shuttle's visual at the server's contact point.
- Give the hitter immediate audio and racket animation feedback on local swing start, even before the server confirms. Swallow the rare rejected swing visually rather than by re-simulating the rally.
- Test at 80 ms, 150 ms and 250 ms RTT with jitter. The feel must stay acceptable at 150 ms, which is realistic for players on mobile networks.

**Warning signs:** Players report "I hit it but it went out" more on mobile networks. Hit rate correlates with ping, but the lag test at localhost shows nothing. The client shuttle snaps by several metres at contact.

**Phase to address:** P6. Research flag: this needs a prototype with a network emulator before committing.

**Basis:** `[SOURCED]` for Valve's statement that projectiles are not lag-compensated and for the TF2 approach (Valve wiki and TF2 wiki). The badminton-specific design `[TRAINING]`.

---

### Pitfall 6: Public launch to a Vietnamese audience without a legal check

**What goes wrong:** The game is free, has no payments and uses guest play, so teams assume no regulatory exposure. Vietnam's Decree 147/2024/NĐ-CP on internet services and online information, as summarised by law firms, sets extra obligations for foreign providers that store data in Vietnam or have more than about 100,000 monthly visits from Vietnam over six months. Those summaries also state that offshore online game services need a local enterprise and licence, and that cross-border game provision is prohibited. Whether a free, non-monetised browser game with no accounts counts as an "online game" under those rules is not settled by the sources reviewed.

**Why it happens:** The rules are in Vietnamese, and the product is described in English as "a browser toy".

**How to avoid:**
- Before public launch targeting Vietnam, get written advice from Vietnamese counsel on: whether the game is an "online game" under the decree; whether guest play with nicknames and a future chat or room system triggers account verification or local-storage duties; and what applies if the server is outside Vietnam.
- Keep a decision record in `.planning/` that names the advice relied on.
- Design so a Vietnam-hosted region could be added later without a rewrite (region is configuration, not code).
- Track monthly Vietnam visits from day one, since the threshold is the trigger for stricter rules.

**Warning signs:** No written legal note exists before deployment. The team plans chat or matchmaking that identifies players without any check.

**Phase to address:** P7 (blocking), but the decision affects P5 (presence) and P6 (chat and room features), so raise it at roadmap time.

**Basis:** `[SOURCED]` for the existence and main terms of the decree (DFDL and Tilleke & Gibbins summaries). The application to this game is unverified, so confidence is LOW for the conclusion and the advice above is to get counsel.

---

### Pitfall 7: Draw-call explosion from the prototype's un-instanced campus and per-avatar skinned clones

**What goes wrong:** The prototype has hundreds of separate meshes, each a draw call, and the campus adds more with cars, trees, lamps, fences and towers. Each shadow-casting light repeats those draws. Then each visible player is a skinned mesh with its own material and skeleton. On a mid-range phone, the CPU spends its frame budget on submission, not on rendering. Frame rate falls as more players appear, which is exactly the shared-campus case.

**Why it happens:** One-mesh-per-object is the default in Three.js examples. Skinned clones look fine in a demo with two characters.

**How to avoid:**
- Measure first: `renderer.info.render.calls` and `renderer.info.render.triangles` per frame, on a mid-range Android and an iPhone, at the campus's busiest spot.
- Merge static geometry by material (one mesh per material per chunk). Use `InstancedMesh` for repeated objects such as trees, lamps, fence posts and windows.
- Share materials across avatars. Vary colour with uniforms or vertex colour, not a new material per avatar.
- For skinned avatars, clone with `SkeletonUtils.clone`, not `Object3D.clone()`. A plain clone shares the skeleton, so every avatar moves together.
- Use LOD or impostor billboards for avatars beyond a distance, and cap the number of full-rig avatars drawn at once.
- Put a draw-call budget in the P1 acceptance criteria. Starting hypothesis, to be measured: about 150 draw calls on a mid-range phone at the busiest view (`[FORUM]`, numbers vary widely).

**Warning signs:** `renderer.info.render.calls` grows with the number of decorative objects. Frame rate drops by a large amount when 20 avatars join. Moving an avatar changes the look of another avatar.

**Phase to address:** P1 (static world), P5 (avatars).

**Basis:** `[FORUM]` for draw-call budgets (budgets quoted in blogs range from about 100 to 500 per frame); the `SkeletonUtils` clone point `[TRAINING]`.

---

### Pitfall 8: Canvas-generated textures and uncompressed GLBs exhaust mobile GPU memory

**What goes wrong:** The prototype generates every texture with 2D canvas, so each texture is a full-size bitmap in memory with no mipmap or compression plan. Adding free GLB models without compression brings large meshes and textures. On iOS, the WebKit GPU process runs out of memory, showing black textures or reloading the page. Reports mention large textures and canvases, and that huge or odd-sized textures crash iOS Safari.

**Why it happens:** Desktops have headroom and developers test on them. Texture size is measured by file size, but GPU memory is width × height × 4 bytes (plus mips), not the compressed file size.

**How to avoid:**
- Set a texture budget: maximum resolution per texture role (for example 1024 for most, 2048 only for hero models), power-of-two sizes, and mipmaps on for everything that is sampled at a distance.
- Bake canvas textures once at load, then drop the CPU-side canvas reference. Do not keep both.
- Consider KTX2 with ETC1S for mobile colour maps, since UASTC uses more VRAM. Verify the exporter pipeline in P0.
- Cap the total texture memory with a runtime check (sum of width × height × 4 × 1.33 across loaded textures) and log it in a debug overlay.
- Keep one decode path per mesh type: Draco for hero assets with few animations, meshopt for animated characters and large sets.
- Dispose unused geometries, materials and textures on scene transitions (campus to arena and back).

**Warning signs:** Safari reloads the page after a few minutes in the arena. Textures appear black after a state change. A debug overlay shows steadily rising GPU memory across transitions.

**Phase to address:** P0 (pipeline rules), P1 (budget enforcement).

**Basis:** `[FORUM]` for iOS large-texture behaviour and the 2048 guidance; `[SOURCED]` for the WebKit GPU-process bug reports (`webkit.org` bugs 289601 and 232357, both about texture or buffer crashes); the KTX2 trade-off from practitioner guides.

---

### Pitfall 9: Context loss on mobile that is never handled or tested

**What goes wrong:** iOS and some Android browsers drop the WebGL context under memory pressure, on backgrounding, or on a GPU process crash. Most three.js demos ignore `webglcontextlost`, so the screen goes black and the game is unrecoverable until the user reloads, losing guest progress and match state.

**Why it happens:** Context loss is rare on a desktop used for development. The restore path is never exercised.

**How to avoid:**
- Listen for `webglcontextlost` on the canvas, call `preventDefault()` to allow restore, and pause the sim.
- On `webglcontextrestored`, rebuild renderer state and reupload assets. Keep everything needed to rebuild on the CPU side (procedural geometry parameters, texture recipes, URLs) rather than the GPU objects.
- Keep guest save data and match state outside the renderer, so a reload is recoverable.
- Test with `WEBGL_lose_context` in a dev build, and with a real device background/foreground cycle.
- Show a clear message with a retry action in Vietnamese if restore fails.

**Warning signs:** No `webglcontextlost` listener in the codebase. Black screen after backgrounding a phone for two minutes.

**Phase to address:** P0 (listener and rebuild design), P1 (test on real devices).

**Basis:** `[FORUM]` for the iOS context-loss reports; the restore approach `[TRAINING]`.

---

### Pitfall 10: Full-resolution bloom and unthrottled pixel ratio on phones

**What goes wrong:** The prototype runs bloom through an EffectComposer. A full-resolution bloom pass on a 3x DPR phone means several full-screen blur passes at up to 9 times the CSS pixel count. Combined with glassmorphism overdraw, this is the most common reason a "beautiful" scene drops to 20 fps. On iOS, a larger drawing buffer also adds memory pressure.

**Why it happens:** Developers tune on a desktop with DPR 1 or 2. The DPR jump on phones is not visible until they test.

**How to avoid:**
- Cap pixel ratio on mobile, for example `Math.min(devicePixelRatio, 1.5)`, and expose a quality setting. Use dynamic resolution scaling that lowers DPR when frame time stays high and raises it back when it recovers.
- Run bloom at half resolution or lower and recreate composer targets on resize only, not on every resize event.
- Make bloom a quality tier, not a fixed feature. Turn it off on low tier and keep the sky, sun and water highlights readable without it.
- Avoid rendering the UI glass effects through the 3D canvas; keep them as DOM overlays with `backdrop-filter` only where they are cheap.
- Check whether the composer's render targets use `HalfFloatType` and confirm the target format works on iOS before relying on it.

**Warning signs:** Frame rate halves when bloom is on. Phones heat up within a minute. Resizing the window (or the iOS address bar) causes a visible hitch.

**Phase to address:** P1.

**Basis:** `[TRAINING]` for the cost model; `[FORUM]` for DPR and resize guidance.

---

### Pitfall 11: Shadow setup that works on the desktop and disappears or stalls on phones

**What goes wrong:** Default shadow frustums cover far too much, so shadow texels are coarse and the look is blocky. `PCFSoftShadowMap` costs noticeably more. Every shadow-casting light adds a full scene draw pass. Shadows enabled for the whole campus can take most of the frame on phones. Developers then disable shadows on phones silently and forget, so the phone build ships with a different look that nobody reviewed.

**Why it happens:** Shadows are the quickest way to make the scene look "real", and the defaults hide the cost.

**How to avoid:**
- Use one directional shadow light for the sun and at most one more for the arenas. Fit the shadow camera tightly to the area around the player.
- Use `PCFShadowMap` as the default; test `VSM` only if its halo artifacts are acceptable. Keep the shadow map at 512 to 1024 on mobile.
- Set `shadow.autoUpdate = false` for static geometry and update the shadow map only when the sun or the casters change.
- Bake static lighting and AO where possible, and keep dynamic shadows for avatars and the shuttle only.
- Make the quality tier explicit in code and in the settings UI. Review the phone look as its own visual baseline.

**Warning signs:** Shadows flicker or swim when the camera moves. Frame time jumps when a car passes. A phone screenshot differs from the desktop screenshot with no note.

**Phase to address:** P1.

**Basis:** `[FORUM]` for PCFSoft cost and shadow tips; general guidance `[TRAINING]`.

---

### Pitfall 12: Shader compile hitches on first use (day/night switch, first arena entry, fireworks)

**What goes wrong:** Three.js compiles a shader program the first time a material and light combination is drawn. The day, sunset and night presets change light counts and material parameters, so a new program appears when the user switches time of day or enters an arena for the first time. The result is a visible freeze of 100 to 500 ms, which mobile users read as a crash.

**Why it happens:** Compilation happens lazily during the first frame that needs it, and nothing in a desktop test warns about it.

**How to avoid:**
- Call `renderer.compile(scene, camera)` during the loading screen, after the presets' lights and materials exist, and do the same for each arena and for the fireworks material.
- Keep the number of distinct material/light combinations small: reuse materials and keep light counts constant across presets (change intensities and colours, not the number of lights).
- Warm up programs for the time-of-day preset when the user changes it, behind a short fade, rather than in the middle of a rally.
- Measure the first-frame time after each transition in the debug overlay.

**Warning signs:** A one-off hitch the first time something appears. Hitch disappears on second visit.

**Phase to address:** P1 (presets), P3 (arena entry).

**Basis:** `[TRAINING]` for the Three.js compile model; the warm-up API is standard.

---

### Pitfall 13: Migrating from r128 silently changes the look, and the change looks like a bug

**What goes wrong:** The prototype uses r128, from around 2021. Current three.js changed several defaults. Colour management is on by default (output in sRGB, textures need the right colour space). Physically correct lighting became the default in r155, so light intensities no longer have the same meaning. The prototype's canvas-generated textures, lights and bloom will look too bright, too dark, washed out or different from the original, and the team will chase phantom bugs.

**Why it happens:** The migration guide is long and the defects are visual. People compare against memory rather than against a reference frame.

**How to avoid:**
- Before porting anything, capture reference screenshots of the prototype at a fixed camera pose for each time-of-day preset, on desktop and at phone size. Keep them in the repo as the visual baseline.
- Set `texture.colorSpace = THREE.SRGBColorSpace` for colour maps (including canvas textures) and leave data maps (normal, roughness) linear. Missing this is the most common washed-out or too-dark cause.
- Retune light intensities after the migration using the baseline, not by copying numbers from r128.
- Check the migration guide for removed or renamed APIs (`outputEncoding` became `outputColorSpace`, `Texture.encoding` became `Texture.colorSpace`, and r128-only features that were removed later).
- Pin the three.js version and upgrade only in dedicated phases with a visual diff.

**Warning signs:** Night looks brighter than the prototype. Colours in the UI and the 3D world do not match. A new texture looks different from the same texture in the prototype.

**Phase to address:** P0 (baseline capture and version pin), P1 (lighting retune).

**Basis:** `[SOURCED]` for the r155 lighting change and the r152 colour changes (three.js wiki migration guide and forum threads); the exact removal version of the legacy-lights flag is not confirmed here.

---

### Pitfall 14: Keyboard focus and IME conflicts (WASD in the nickname box, Vietnamese typing broken)

**What goes wrong:** Game controls are bound to `keydown` on `window`. Typing a nickname with W, A, S or D then moves the avatar. Vietnamese input methods (Telex and VNI) use IME composition, so the game receives partial key codes during composition; a naive key handler can cancel composition or swallow keystrokes. Name fields drawn in canvas or without real `<input>` elements break the IME completely.

**Why it happens:** Keyboard handlers are written once and not scoped to focus. Teams test with English keyboard input only.

**How to avoid:**
- Bind game keys to the canvas or check `document.activeElement` and ignore game keys when any text input is focused.
- Ignore key events with `event.isComposing === true` and with `keyCode 229`.
- Use real DOM `<input>` elements for the nickname, room name and any future chat. Do not draw text fields on the canvas.
- Test with a Vietnamese IME (Telex and VNI) on desktop and with the iOS and Android keyboards on phones.
- Keep the game paused or input-muted while a text field has focus.

**Warning signs:** The avatar walks while the user types a name. Diacritics do not appear or appear one step late in name fields.

**Phase to address:** P2 (input), P5 (name and room UI).

**Basis:** `[TRAINING]` for IME and `keydown` semantics; the nickname issue is a standard game-UI defect.

---

### Pitfall 15: Click-to-run and camera-relative input that steers wrong after rotation

**What goes wrong:** The prototype's click-to-run adds the camera angle to a world-space direction, so the avatar steers wrong after the camera rotates. Click-to-run also overrides WASD until arrival and can stick forever on the fountain (documented defects). Migrating these into a touch layer doubles the failure: a touch drag meant for the camera also moves the avatar.

**Why it happens:** Movement and camera share one input stream. Mixing two intent sources (keyboard, click target, touch joystick) without an explicit priority creates states nobody tests.

**How to avoid:**
- Define one movement intent per frame from a prioritised list: keyboard or joystick (explicit) beats click-to-run (implicit), and click-to-run is cancelled by any manual input or by a timeout.
- Convert intent to world space through the camera's yaw (camera-relative), in one function with unit tests for 0, 90, 180 and 270 degrees.
- Add a stuck-state guard: click-to-run times out after N seconds or when the path is blocked.
- Keep camera drag and avatar movement on separate touch regions with explicit gesture rules.

**Warning signs:** Avatar drifts after the camera rotates. Stop button or tap-to-move leaves the avatar moving. Behaviour depends on the order of input events.

**Phase to address:** P2.

**Basis:** Prototype defects documented in the project's own notes (`.planning/PROJECT.md`); the fix pattern `[TRAINING]`.

---

### Pitfall 16: Bot AI that is either unbeatable or scripted and boring

**What goes wrong:** Two failures dominate. (a) A bot with perfect prediction, instant reaction and no misses feels like a cheat, and players quit after a few rallies. (b) A bot that always returns to centre and hits a cross-court or a clear is predictable, and players learn it in minutes. Bot AIs that choose a shot by distance alone never drop or smash, so rallies are long and dull.

**Why it happens:** Bots are tuned by eye on one player's skill. "Fair" is not defined. Random noise is added to aim, which looks like a bad bot rather than a human mistake.

**How to avoid:**
- Define fairness as error frequency and error timing. Sports game research on AI fairness points to how often the AI causes errors being more important than how large they are; a sports design article makes the same point about random bad outcomes (`[SOURCED]`, Game Developer analysis).
- Give each tier a small set of human-like limits: reaction delay (sampled per shot, not per frame), a bounded prediction error that grows with shot speed, a maximum movement speed equal to the human's, and occasional lapses rather than constant noise. Time-varying skill with short lapses is the approach in a racing-AI chapter (`[SOURCED]`).
- Shot selection by situation: opponent's position, shuttle height and the bot's own court coverage. Include clear, drop, smash and net shot as options, weighted by situation, so rallies vary.
- Calibrate with a headless harness: run thousands of simulated rallies per tier and measure win rate, average rally length and the fraction of unforced errors. Tune against those numbers, then playtest.
- Bots must use the same sim rules as humans (same racket reach, same swing timing). No bot-only physics.

**Warning signs:** The bot never misses a shot it could reach. Rallies end in the same shot every time. The team cannot say what "easy" means numerically.

**Phase to address:** P4 (singles), extended in P4 for doubles.

**Basis:** `[SOURCED]` for the principles (Game Developer analysis of sports AI fairness; GameAIPro racing chapter on time-varying skill; EA FC tiers separating reaction speed from other skills). Numbers `[TRAINING]` and must come from playtesting.

---

### Pitfall 17: Doubles bots that fight over the shuttle or ignore the human partner

**What goes wrong:** Two bots on a team both chase the same shuttle and collide, or both stand still because each assumes the other will move. In a mixed team (one human and one bot), the bot steals shots from the human, or the bot waits forever and leaves the human alone.

**Why it happens:** Doubles role logic is an afterthought after singles is working. Each bot is written as an independent agent.

**How to avoid:**
- Assign roles per rally, not per frame: front and back, with a hysteresis rule (switch only when the shuttle crosses a threshold or the current assignment is stale) so roles do not flip-flop.
- Shot ownership: exactly one player is "claimed" to hit a shuttle at a time. A claim is taken when the shuttle enters the player's reach, with a tie-break rule and a short grace window for a human partner.
- A bot must not take a shot the human has claimed unless the human has been idle past a threshold.
- Test with all combinations: 2 bots, 1 human + 1 bot (in both seats), 2 humans with a bot filling the empty seat in a 1v1 mismatch case.

**Warning signs:** Two characters swing at the same shuttle. The human reports "the bot took it". A team with a bot never returns to a neutral position.

**Phase to address:** P4 (doubles bots), P6 (server ownership of claims).

**Basis:** `[TRAINING]`. Standard multi-agent coordination issue; not checked against a specific source in this run.

---

### Pitfall 18: Disconnects mid-rally, phone locks and bot takeover

**What goes wrong:** On a phone, the most common disconnect is the screen locking or a call coming in. Mobile browsers suspend the WebSocket and the audio context on backgrounding. When the player returns, the socket is dead, the match has moved on, and the player's avatar is either frozen in the court or handed to a bot that then gets confused when the human returns. In doubles, a silent bot takeover can also leave the partner stranded.

**Why it happens:** Disconnects are tested by closing the tab on a desktop. Phone-specific suspension and the reconnect race are not tested.

**How to avoid:**
- Hold the seat for a reconnect window (for example 20 to 30 seconds; Colyseus `allowReconnection` supports this, and it is required in the current API). Mark the player as disconnected in state rather than removing them.
- Freeze the rally when a player drops. Do not let the match sim run with an unknown player.
- If the window expires, apply a defined rule: bot takeover for the remainder of the match, or forfeit, decided by the product. Make the bot takeover visible to other players.
- On reconnect, return control only at a rally boundary, with a fresh state snapshot. Do not resume mid-swing.
- Test by locking the phone for 30 seconds mid-rally, on iOS and Android, and by killing the server process during a match.

**Warning signs:** Players rejoin and find a stuck avatar. Two clients both control the same seat after reconnect. Matches continue with no one at a seat.

**Phase to address:** P6.

**Basis:** `[SOURCED]` for the Colyseus reconnection API (docs.colyseus.io reconnection page, search summary); the phone-lock behaviour `[FORUM]`.

---

### Pitfall 19: Mixing rules and scoring bugs that look fine in a demo

**What goes wrong:** Rally-point scoring, serving side, doubles service-court rotation, line calls on boundary touches, and net-cord rules are implemented approximately. Scores look reasonable until a long match exposes an error: the server serves from the wrong court after a deuce, or a shot landing exactly on the line is called out on one client and in on another.

**Why it happens:** Rules are written from memory. Boundary tests use exact comparisons on floats.

**How to avoid:**
- Write the rule set into a spec file in P3 with the BWF references. Include dimensions: court 13.40 m long; singles width 5.18 m, doubles width 6.10 m; net height 1.55 m at the posts and 1.524 m at the centre; rally-point scoring to 21 with a cap at 30 (`[TRAINING]`, verify current BWF rules before coding).
- Make line calls on the server with a fixed tolerance band (for example half a centimetre) and always the same comparison.
- Unit-test the state machine for serve, rally, point, game and match transitions, including deuce, the cap at 30, doubles serve rotation and the serve side by score parity.
- Log every point with the tick and reason. A bug report then becomes a replay, not a memory.

**Warning signs:** The score on the scoreboard differs between two clients. Serving side is wrong after the first deuce. A line call changes when the frame rate changes.

**Phase to address:** P3 (rules and state), P6 (authority).

**Basis:** Dimensions and scoring `[TRAINING]` (long-standing BWF rules; re-check current edition).

---

### Pitfall 20: Testing netcode only on localhost

**What goes wrong:** On localhost, the RTT is about 1 ms with no loss or jitter. The netcode appears perfect. Real players on mobile networks see 80 to 250 ms RTT, jitter spikes and occasional loss, and the first real match feels broken.

**Why it happens:** Local tests are fast. Network emulation takes setup.

**How to avoid:**
- Build a network-conditions switch into the dev client: fixed added latency, jitter, and packet loss, applied to both send and receive.
- Use a proxy or OS-level shaper (for example `tc netem` on Linux, or Network Link Conditioner on macOS) for scripted tests at 80, 150 and 250 ms with 2 to 5 percent loss.
- Add a metric dashboard in the dev build: RTT, snapshot age, input-to-hit latency, rewind window used, rejected swings. Track them per match.
- Acceptance: 150 ms RTT with 2 percent loss must still allow a playable rally with no unexplained rejected swings.

**Warning signs:** Netcode "works" in tests but players report input lag. Rejected swings are not logged.

**Phase to address:** P6 (must be set up before the netcode is considered done).

**Basis:** `[TRAINING]` for the approach. The latency figures are general, not measured for this project.

---

### Pitfall 21: Single campus room and O(n²) presence

**What goes wrong:** Everyone online sits in one room and every client receives every avatar's transform. With 50 players at 10 Hz and 40 bytes per avatar, a client receives about 20 KB/s. At 200 players it receives about 80 KB/s and the server sends each update to everyone (quadratic). Phones also have to draw and animate every avatar, which fails for the draw-call reasons above. It is the public-launch scenario, and it arrives before anyone has load-tested it.

**Why it happens:** "Everyone online appears in the same campus" is the requirement, so the first implementation is the literal one.

**How to avoid:**
- Use area-of-interest. Divide the campus into cells, and send each client only the avatars in its own and neighbouring cells. Grid AOI is the standard pattern in multiplayer engines (`[SOURCED]` for the approach, from engine documentation summaries).
- Cap the number of players per campus channel (for example 40 to 60) and run multiple channels ("Đà Nẵng 1, 2, …") rather than one large room. Show the real count per channel.
- Lower the presence update rate for far avatars and send positions with quantisation.
- Render cap: show at most N full avatars nearby; show the rest as low-LOD or as dots on the minimap.
- Load-test with bots that wander, at 50, 100 and 200 simulated clients, and measure server CPU, outbound bandwidth and client frame time.

**Warning signs:** Bandwidth per client grows with the total online count. The campus frame rate falls as more people join. The server CPU graph follows the square of player count.

**Phase to address:** P5 (design); P5 load test before public deployment in P7.

**Basis:** `[SOURCED]` for AOI as the standard method; bandwidth arithmetic `[TRAINING]`; channel cap is a recommendation to measure.

---

### Pitfall 22: Room-transition races (campus, arena, match and back)

**What goes wrong:** A player moves from campus into an arena, joins a match room, and leaves. Joins can fail when a room is full or closed, the old presence is not cleaned up, and the player appears twice (in campus and in a match), or in neither. Disconnects during transitions leave orphan rooms with stale seats.

**Why it happens:** Room joins are asynchronous and the transitions are written as sequences without failure paths.

**How to avoid:**
- Model transitions as a state machine on the client and the server: `campus -> joiningMatch -> inMatch -> leavingMatch -> campus`, with a defined failure path back to campus and a visible toast.
- The client leaves the campus presence before joining the match, or keeps a single ghost marker with a "busy" state, but never both.
- Clean up rooms when the last human leaves, after a timeout. Add a maximum lifetime for rooms with no activity.
- Test the transition with a slow join (throttled), a full room and a dropped connection during the join.

**Warning signs:** Players appear twice on the campus. Empty match rooms accumulate in the server logs. A player is unable to re-enter after a failed join.

**Phase to address:** P5 (campus presence), P6 (match rooms).

**Basis:** `[TRAINING]`.

---

### Pitfall 23: WebSocket transport and head-of-line blocking for fast state

**What goes wrong:** WebSocket runs over TCP. When one packet is lost on a mobile network, every later message waits behind it until the retransmit arrives, so the shuttle state arrives in bursts. For a fast shuttle, this shows up as jitter and snap-backs, even when average latency is fine.

**Why it happens:** WebSocket is the default and works well for turn-based and slow state. Teams keep the default for shuttle state without measuring the burst pattern.

**How to avoid:**
- For v1, WebSocket is the safe default for reliability and browser support. Keep snapshots small and drop stale ones: each snapshot carries a tick number, and the client never applies an older tick.
- Send the shuttle at a rate that does not need every intermediate tick (for example 30 Hz snapshots with the server sim at 60 Hz).
- Measure burst pattern (time between received snapshots) on a lossy network before deciding on another transport.
- If unreliable transport is needed later (WebRTC data channels or WebTransport), check the current iOS Safari support first, since it has changed over versions.

**Warning signs:** Shuttle moves in visible bursts on lossy networks, while the RTT average looks fine. Snapshot inter-arrival time has a long tail.

**Phase to address:** P6 (measure); decide the transport in P6 planning.

**Basis:** `[TRAINING]` for the TCP/WebSocket behaviour; the iOS transport support question is unverified.

---

### Pitfall 24: Hosting an always-on game server on a free tier that sleeps

**What goes wrong:** Free tiers on several platforms spin down a web service after about 15 minutes without HTTP traffic and take about a minute to start again. A game server that expects players to connect instantly sees a long first connect, and the rooms it holds are lost when it sleeps or redeploys. Serverless functions cannot hold long-lived WebSocket rooms at all.

**Why it happens:** The static site and the game server are deployed to the same platform by default, and the cheap tier looks fine in a test with one player.

**How to avoid:**
- Choose a plan that keeps the game process always running (a paid always-on instance is the realistic option; the smallest always-on tiers are a few US dollars a month to low tens, and must be confirmed on each provider's current pricing page).
- Deploy the static client to a static host or CDN and the game server to a long-running container or VM. Do not put the game server on a serverless platform.
- Choose a region close to Vietnam (Singapore or nearby) and measure RTT from Đà Nẵng before committing.
- Implement graceful shutdown: on SIGTERM, stop accepting new rooms, let active matches finish or be ended cleanly with a message, then exit.
- Set a platform health check that does not depend on a player being connected, and an idle-timeout ping on WebSockets so reverse proxies do not close quiet connections (proxy idle timeouts vary by provider; set and verify them).
- Plan for egress costs: estimate bytes per player-hour from the presence and match rates above.

**Warning signs:** The first player after an idle period waits about a minute. A deploy wipes all active matches. The bill grows with campus idle time.

**Phase to address:** P7 (plan the plan in P5 and P6, since presence and match rates drive cost).

**Basis:** `[FORUM]` for the spin-down behaviour and pricing (third-party comparisons; Render's free tier behaviour is described in its own articles, but pricing and bandwidth caps change often). Re-check provider pricing before committing.

---

### Pitfall 25: Client and server versions drift after a deploy

**What goes wrong:** The static client is cached by players' browsers and the game server is redeployed with a new message format. Old clients connect to the new server and fail in confusing ways, or new clients connect to an old server that does not understand a new message. Vite's hashed chunks also break: after a deploy, an open tab that tries to load a chunk that no longer exists fails with "failed to fetch dynamically imported module", and the game looks broken.

**Why it happens:** Deploys are treated as atomic, but browsers hold old code for hours. Protocol versions are not part of the handshake.

**How to avoid:**
- Put a protocol version in the connection handshake. On mismatch, show a Vietnamese "please refresh" message, not a silent failure.
- Keep the built client's hashed assets for at least one deploy cycle, or handle the dynamic-import failure by prompting a reload.
- Cache policy: `index.html` short or no-cache; hashed assets long-lived. Test it in a real browser with a previous build still open.
- Make match-breaking changes only at a planned maintenance window, with a message in the lobby beforehand.

**Warning signs:** Players report a blank screen after a deploy. Reloading fixes it. Server logs show messages of unknown type.

**Phase to address:** P0 (versioning in the handshake), P7 (deploy process).

**Basis:** `[TRAINING]` for the protocol approach; the dynamic-import failure is a common Vite/webpack deployment issue.

---

### Pitfall 26: iOS Safari deletes guest progress after seven days

**What goes wrong:** Guest play saves avatar and coins in the browser. Safari's Intelligent Tracking Prevention caps script-writable storage (localStorage, IndexedDB, and the Cache API) for a site. If there is no user interaction with the site for 7 days while Safari is used, that storage is deleted. A returning iPhone player loses coins and avatar with no warning. A home-screen web app keeps its own separate storage from the Safari tab, so the two appear as different players.

**Why it happens:** localStorage works in every test. The seven-day rule is a Safari-only policy that appears in no desktop test.

**How to avoid:**
- Tell the player about the risk in Vietnamese, in a non-intrusive way, and offer an export and import code for the avatar and coins (no accounts in v1, so a code is the realistic option).
- Save to localStorage and IndexedDB both, with a version field and a checksum, and restore from whichever is intact.
- Do not promise progress persistence in copy or in the store page until the export path exists.
- Test the path by simulating an unused period on a device or by manually clearing storage.
- Keep the seam for accounts open so the save format can move to a server later.

**Warning signs:** Support reports "coins reset" from iPhone users only. Coins appear in Safari but not in the home-screen version.

**Phase to address:** P0 (save format), P5 (guest identity).

**Basis:** `[SOURCED]` for the 7-day cap on script-writable storage (WebKit/Safari 13.1 policy, summarised in Apple-era articles; a WebKit bug report notes inconsistent behaviour, and one 2023 report of erasure is marked fixed). The home-screen storage split `[TRAINING]`.

---

### Pitfall 27: Touch controls that fail on iPhone Safari

**What goes wrong:** Several iOS Safari behaviours break touch-first games at once. `100vh` is taller than the visible area when the address bar is shown, so the bottom controls sit under the toolbar. The address bar appearing and disappearing fires resize events, and repeated `renderer.setSize` calls leak memory on iOS. Double-tap zoom and edge gestures fire `pointercancel`. A canvas tap can bring up the bottom address bar on each tap. `touchcancel` is not handled, so a finger "stays down" after a system gesture and the avatar keeps running.

**Why it happens:** Touch testing happens in Chrome device mode, which does not reproduce Safari's viewport, gesture and toolbar behaviour.

**How to avoid:**
- Size the app with `dvh`/`svh`/`lvh` units (or JS-based sizing from `visualViewport`), and respect `env(safe-area-inset-*)` for notch and home-indicator areas.
- Debounce resize, and call `renderer.setSize` only when the size actually changes.
- Set `touch-action` on the canvas and the control surface (`none` for controls, `manipulation` for scrollable UI), and disable overscroll (`overscroll-behavior: none`).
- Handle `pointercancel` and `touchcancel` as "release all inputs".
- Use a non-passive `touchstart` listener with `preventDefault()` only on the control surface, not the whole page.
- Show a "rotate your phone" overlay for portrait if the match needs landscape. iOS Safari does not allow orientation lock outside fullscreen or installed web apps.
- Do not rely on element fullscreen on iPhone Safari (video-only in practice on iPhone; verify on the current iOS version).
- Test on real iPhones (at least one older and one current model), in Safari and in the home-screen web app.

**Warning signs:** Bottom buttons are hidden under the toolbar. The avatar keeps moving after the user swipes to the home screen. Memory grows as the address bar toggles.

**Phase to address:** P2 (controls), P1 (resize path).

**Basis:** `[FORUM]` for the 100vh, address bar, pointercancel and resize leak reports (blogs and WebKit bugs; mixed quality). The orientation and fullscreen limits `[TRAINING]`.

---

### Pitfall 28: Mobile audio that never unlocks, or stops after backgrounding

**What goes wrong:** iOS Safari requires a user gesture to start audio. Creating an `AudioContext` outside a gesture, or creating it asynchronously after one, gives silent playback. After switching apps, the context is suspended and needs another gesture. Hit sounds then arrive late or never.

**Why it happens:** Audio is added after the gameplay, when there is no tap moment to attach to, and the first test is on desktop.

**How to avoid:**
- Create the `AudioContext` inside the first user gesture (a "Start" or "Play" tap) and call `resume()` in the same handler, even if the state already reads running.
- Listen for `visibilitychange`, call `resume()` on return, and if it is rejected show a tap-to-resume prompt.
- Bind to both `click` and `touchend` on the start control, since behaviour differs by iOS version.
- Keep an audio "unlock" step in the loading flow and tell the user what it does.

**Warning signs:** No sound on iPhone until a reload. Sound stops after a phone call or a notification.

**Phase to address:** P2.

**Basis:** `[FORUM]` for the unlock and resume behaviour (developer threads 2015–2022; WebKit bug reports); the exact current iOS behaviour is unverified.

---

### Pitfall 29: Nickname and room-name abuse, and XSS through name tags

**What goes wrong:** Public nicknames and room names carry offensive text, impersonation, and markup. If name tags are written with `innerHTML`, a crafted nickname runs script in every other player's browser. Without a filter, room lists fill with abuse in Vietnamese as well as English.

**Why it happens:** Name tags are rendered with string templates for convenience, and moderation is considered later.

**How to avoid:**
- Render all names with `textContent` or canvas text, never `innerHTML`. Escape anything that reaches the DOM.
- Validate server-side: length limits, allowed character set (Vietnamese letters with diacritics must be allowed), and a profanity blocklist maintained for Vietnamese and English.
- Rate-limit room creation and name changes per connection.
- Give room hosts a kick and a locked-room option, and give players a report-and-mute action for the campus.
- Never trust the client's nickname for identity. The server assigns the session ID and treats the nickname as display only.

**Warning signs:** Name tags render HTML tags as markup. Room list has repeated abusive names. A single client can create dozens of rooms in a minute.

**Phase to address:** P5 (names and presence), P6 (rooms).

**Basis:** `[TRAINING]` (standard web security practice applied to game names).

---

### Pitfall 30: Name tags and Vietnamese text drawn before the web font loads

**What goes wrong:** Name tags are drawn to a canvas texture at spawn. If the Vietnamese-capable web font is not loaded yet, the canvas falls back to a system font, which often lacks some diacritic combinations, so names appear with missing or wrong marks on some devices. The fallback also differs between iOS and Android, so the same name looks different per device.

**Why it happens:** Canvas text uses whatever font is available at draw time, and the font load is asynchronous.

**How to avoid:**
- Choose a font with full Vietnamese coverage (Latin Extended Additional glyphs), and self-host it so it does not depend on a third-party font request.
- Wait for `document.fonts.load()` for the exact font and size before generating any canvas text, and regenerate name textures once the font is ready.
- Cache name textures by name and font version, and cap the cache size.
- Test with long names containing stacked diacritics on iOS and Android.

**Warning signs:** Name tags show boxes or wrong diacritics only on some devices. Names look different after a reload.

**Phase to address:** P1 (fonts), P5 (name tags).

**Basis:** `[TRAINING]`.

---

### Pitfall 31: Performance measured for 30 seconds on one device

**What goes wrong:** A phone starts fast, then thermal throttling and battery saver cut the GPU and CPU clocks after a few minutes. Low Power Mode on iPhone also reduces frame rate for Safari (reported as a cap near 30 fps; verify). The campus runs at 60 fps in the first minute and 25 fps in the fifth, and the team's frame-time chart shows nothing wrong because it only sampled the start.

**Why it happens:** Performance checks are short and on the developer's device, usually plugged in and cool.

**How to avoid:**
- Set performance acceptance as a sustained test: 10 minutes of campus wandering and 5 matches in a row on a mid-range Android and an older iPhone, with frame time logged throughout.
- Log frame time percentiles (p50, p95, p99), not averages.
- Test with the battery at 20 percent and Low Power Mode on, once per release.
- Ship an adaptive quality mode (DPR, bloom, shadow, avatar LOD) driven by measured frame time.

**Warning signs:** Frame rate drops after the first few minutes. Complaints about heat or battery from testers.

**Phase to address:** P1 (budget), P7 (release checks).

**Basis:** `[TRAINING]` for throttling; Low Power Mode frame cap is `[FORUM]` and needs device verification.

---

### Pitfall 32: Migrating the prototype and carrying its defects forward

**What goes wrong:** The team ports the prototype module by module and copies the behaviour along with the bugs: fixed `dt`, click-to-run stuck on the fountain, circular colliders on rectangular buildings (pickleball court fully blocked), missing world boundary, hard-coded room list, snack buffs that never expire, and a static FPS counter. The rebuilt project looks like a prettier prototype with the same flaws.

**Why it happens:** The prototype is the reference, and "same behaviour" is the easiest acceptance test to write.

**How to avoid:**
- Write the parity list from the prototype's documented gaps in `.planning/PROJECT.md`, and mark each item as "fix", "keep" or "drop" before porting.
- Port behaviour as specification, not code. Rewrite the loop, input, colliders and room list against the spec.
- Keep `original-code/` untouched as the visual baseline (already a project decision), and compare screenshots against it at each phase's exit.
- Use time-based buff expiry (sim time) and the server room list from the start.

**Warning signs:** Ported code has comments like "same as prototype". Acceptance tests are "matches prototype behaviour" with no list.

**Phase to address:** P0 (parity list), each phase exit.

**Basis:** Defects listed in `.planning/PROJECT.md` (project's own audit).

---

### Pitfall 33: Tailwind Play CDN and duplicate script loads carried into production

**What goes wrong:** The prototype loads Tailwind from its browser CDN script, and loads `three.min.js` twice. Tailwind's Play CDN is documented for development and is not intended for production (`[TRAINING]`). Duplicate Three.js loads create two `THREE` globals, and unused classes such as `w-88` (not a real Tailwind class) silently render nothing.

**Why it happens:** CDN scripts make a single HTML file work. The modular build keeps the CDN because "it already works".

**How to avoid:**
- Move Tailwind into the build (PostCSS or the Vite plugin), with content paths set so unused classes are purged and typos fail visibly in review.
- Import Three.js once, from npm, and enforce a single import in lint rules.
- Add a build check that fails when a class in the source has no matching utility or rule.
- Vendor Phosphor Icons through npm (MIT licence, record it in the licence manifest) rather than CDN.

**Warning signs:** Two THREE warnings in the console. A layout that differs between the prototype and the build with no code change.

**Phase to address:** P0.

**Basis:** Prototype defects from `.planning/PROJECT.md` (`three.min.js` twice, `w-88`); the Play CDN production note and Phosphor licence `[TRAINING]`.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Client-computed shuttle and score for online play | Fast to build, looks responsive | Cheating, desyncs, rewrite of the match core | Never |
| Linear damping instead of quadratic shuttle drag | One line of code | Wrong feel at speed, retuning every time physics changes | Never for the shuttle; acceptable for campus props |
| One mesh per decorative object | Simple, easy to edit | Draw-call wall on phones | Only for a few hero objects |
| Canvas textures generated at runtime with no size cap | No asset pipeline needed | GPU memory and iOS crashes | Prototype only |
| Bloom at full resolution | Looks good on desktop | Frame drops on phones | Desktop-only quality tier |
| `window` keydown handlers for game controls | Works in tests | Typing breaks, IME breaks | Never |
| Single campus room with everyone | Simple, matches the "shared world" spec | Bandwidth and rendering scale badly | Up to about 40 to 60 players per channel |
| Bots that run on the host's client | No server bot logic | Host advantage, desync, cheating | Never for online play |
| Engine CCD on everything | Less code for tunnelling | Step cost, unpredictable feel | Enable only on the shuttle if at all |
| localStorage as the only save | Works everywhere in tests | iOS 7-day eviction | Acceptable with the export/import code |
| CDN scripts in production | No build step | Unpinned versions, Tailwind not for production | Prototype only |
| Free tier for the game server | Zero cost | Sleep, cold start, lost rooms on deploy | Dev and test only |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| GLB models (Sketchfab, Poly Pizza, Quaternius, Kenney) | Assuming "free" means usable commercially, or copying a CC-BY model without a credit line | Record licence, author, URL, and attribution text per file in a manifest; ship credits in-game; drop any NC or editorial-only model |
| glTF loader | Mixing Draco and meshopt on one file, or forgetting the decoder path | One compression per file; attach `DRACOLoader` or `MeshoptDecoder` to `GLTFLoader` in the loader setup |
| glTF from different tools | Unit scale and axis mismatch (Blender Z-up vs glTF Y-up), different rig names and bind poses | Normalise all imports in one bake step; check scale and forward axis with a test scene before use |
| Colyseus rooms | Holding two rooms at once during transitions, or no `allowReconnection` | Single active room per client; reconnection window on drop; skip the window on consented leave |
| Colyseus state | Sending high-frequency shuttle data through schema patches with unnecessary fields | Keep the shuttle compact; send presence on a lower rate; measure patch size |
| Rapier (if used) | Client and server on different versions, so floating-point results differ | Pin the exact version on both sides; use the same WASM build; avoid `Math.sin`/`cos` in setup (per Rapier's determinism guide) |
| Static hosting for the client | Serving `index.html` with long cache headers | `index.html` no-cache; hashed assets immutable |
| Reverse proxy in front of WebSocket | Idle timeout closes quiet connections; missing Upgrade headers | Heartbeat ping; set and verify provider idle timeout; confirm Upgrade pass-through |
| Browser audio | Creating `AudioContext` outside a gesture | Create and resume inside the first tap handler |
| Web fonts for canvas text | Drawing names before the font loads | `document.fonts.load()` before drawing; regenerate when ready |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Un-instanced decorative meshes | `renderer.info.render.calls` grows with decor | Merge static geometry; `InstancedMesh` for repeats | Mid-range phones with the full campus |
| Per-avatar materials and skeleton clones | Frame time grows with each joined player | Shared materials; `SkeletonUtils.clone`; LOD | Around 20 visible avatars |
| Full-resolution bloom at DPR 3 | Frame rate halves when bloom is on | Half-resolution bloom; DPR cap; quality tiers | Any 3x DPR phone |
| Shadows over the whole campus | Blocky shadows; frame spikes when cars pass | Tight shadow camera; 1 to 2 shadow lights; static baked lighting | Phones at launch |
| Shader compile on first use | One-off freeze on preset change or arena entry | `renderer.compile` during loading; constant light counts | First use of each preset or arena |
| Allocations in the update loop | Periodic stutter on iOS Safari | Reuse vectors and matrices; no object literals per frame | Long sessions |
| Unbounded campus presence broadcast | Bandwidth and frame time grow with online count | AOI cells; channel cap; lower rate for far avatars | Tens of players in one room |
| Uncompressed, uncapped textures | GPU memory climbs; iOS reload | Texture budget; mipmaps; KTX2 or WebP where supported | After a few arena visits |
| Resize handler that resizes the renderer every event | Hitch and memory growth on iOS address-bar toggles | Debounce; set size only on change | Each time the toolbar toggles |
| CSS2DRenderer name tags | DOM layout cost grows with player count | Canvas sprite name tags with a texture cache | Around 30 visible names |
| Particle fireworks with many draw calls | Hitch during night fireworks | One `Points` draw per burst; capped particle count | Multiple bursts at once |

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Client sends shuttle state, score or position as authoritative | Cheating in every online match | Server owns sim; client sends inputs only |
| No validation of swing parameters | Speed hacks, impossible smashes, aimbot-like aim | Clamp speed and aim; cooldown; reach check on server |
| Name tags written with `innerHTML` | Script execution in other players' browsers | `textContent` or canvas text; escape all user strings |
| No rate limit on messages or room creation | Message floods, room spam, server exhaustion | Per-connection limits; room creation limit; WebSocket connect limit per IP |
| Trusting client time for sim or scoring | Time manipulation, desync | Server tick; client time for display only |
| Exposing internal room IDs or seat tokens | Hijacking a seat or room | Random reconnection tokens; server-side seat check on every input |
| Shipping a Vietnamese public game without a legal review | Regulatory action or forced shutdown | Counsel's written note before launch (see Pitfall 6) |
| Storing guest save data with no integrity check | Easy edits to coins and avatar | Version and checksum; treat as cosmetic only, never ranked |
| Leaving debug endpoints or `console` network logs in production | Information leak about rooms and players | Build flag removes debug routes and verbose logs |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Click-to-run stuck on the fountain | Avatar will not stop, players think the game froze | Timeout and any-input cancel |
| Bot that never misses | Players quit after two matches | Tiered fairness with lapses, measured by win rate |
| Bot that always plays the same shot | Rallies feel scripted | Situational shot choice with weights |
| Silent bot takeover in doubles | Partner feels abandoned or the bot feels like a cheat | Visible takeover; defined rule for rejoin |
| Touch controls hidden under the iPhone toolbar | Cannot play on iPhone | `dvh`/`svh` sizing; safe-area insets |
| Landscape needed with no prompt | Portrait players see a broken layout | Rotate overlay; test both orientations |
| Swing timing that depends on frame rate | Same swing hits on one device and misses on another | Timing in sim ticks, not frames |
| Hit feedback delayed by network | Players swing twice | Immediate local animation and sound on swing start |
| Guest progress lost after a week on iPhone | Players feel cheated, leave bad reviews | Export/import code; clear copy about where progress lives |
| Vietnamese typed into the game moves the avatar | Frustration at the name field | Focus-aware key handling; IME-safe events |
| Name tags with missing diacritics | Looks broken to Vietnamese players | Self-hosted Vietnamese-capable font; font-ready gate |
| "Rejected" swing with no explanation | Players blame the netcode without knowing why | Subtle "late swing" message with the reason |
| Room list that only refreshes on a reload | Players see full rooms and cannot join | Push room updates or back-off polling |

## "Looks Done But Isn't" Checklist

- [ ] **Shuttle physics:** Often missing a swept test; verify that a 120 m/s smash cannot pass through the racket or the net at 30 Hz, 60 Hz and 120 Hz display rates.
- [ ] **Shuttle drag:** Often using linear damping; verify with the landing-distance harness that a full-power clear lands near the back line from baseline, and that a drop dives steeply.
- [ ] **Game loop:** Often fixed `dt`; verify identical speed at 60 Hz and 120 Hz, and no burst after a 10-second tab background.
- [ ] **Netcode:** Often tested on localhost; verify playability at 150 ms RTT with 2 percent loss and jitter, with rejected swings logged.
- [ ] **Reconnect:** Often only tested by closing the tab; verify a 30-second phone lock mid-rally on iOS and Android, then a server restart mid-match.
- [ ] **Doubles:** Often only 2 bots tested; verify all combinations (2 bots, 1 human plus 1 bot in each seat, 2 humans with bot-filled seat in a mismatch).
- [ ] **Bots:** Often "it plays"; verify win rate, rally length and unforced-error rate per tier against the stated targets.
- [ ] **Scoring:** Often correct for singles only; verify deuce, the cap at 30, doubles serve rotation and serving side by score parity.
- [ ] **Campus presence:** Often tested with 5 players; verify 100 to 200 simulated clients with bandwidth per client and frame time on a mid-range phone.
- [ ] **Mobile performance:** Often 30 seconds on a cool device; verify 10 minutes of play, battery at 20 percent, Low Power Mode on, p95 frame time.
- [ ] **Context loss:** Often no listener; verify `WEBGL_lose_context` restore in a dev build and a real device background cycle.
- [ ] **Textures:** Often no budget; verify the texture memory overlay stays under the phone budget after five arena visits.
- [ ] **Look parity:** Often "looks fine"; verify against the prototype reference frames for day, sunset and night, desktop and phone size.
- [ ] **Licences:** Often "CC0 assumed"; verify every GLB has an entry with licence, author, URL and credit text, and the credits screen shows them.
- [ ] **Audio on iPhone:** Often silent after backgrounding; verify sound after a call, a home-screen switch and a lock.
- [ ] **Touch:** Often only Chrome device mode; verify on a real iPhone in Safari and in the home-screen web app, in both orientations, with the toolbar toggling.
- [ ] **Vietnamese input:** Often English only; verify Telex and VNI in the nickname and room name, with no avatar movement while typing.
- [ ] **Guest save:** Often only tested in one browser; verify export/import round trip, and the copy that explains where progress lives.
- [ ] **Deploy:** Often "it worked on my machine"; verify WSS, always-on instance, graceful shutdown, client-version mismatch message, and an old tab still open after a deploy.
- [ ] **Legal:** Often "free game, no issue"; verify the written counsel note exists before public launch.

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Client-authoritative match core discovered late | HIGH | Move the sim to the server behind the same tick and input contracts; keep the client as a predictor only; rewrite the hit path first, then presence |
| Linear damping shipped as shuttle drag | MEDIUM | Replace with quadratic drag behind a constant; retune with the landing harness; re-playtest the feel |
| Draw-call wall found on phones | MEDIUM | Instance and merge static geometry by material; move decor to batched chunks; re-measure with `renderer.info` |
| iOS crashes from texture memory | MEDIUM | Cap texture sizes; compress to KTX2 or WebP where supported; dispose on transitions; add the texture overlay to find the worst asset |
| Context loss with no restore | MEDIUM | Add listeners and rebuild path; move save state out of the renderer; add a retry message |
| Bot unbeatable or scripted | LOW | Add reaction delay and lapses; add situational shot weights; re-run the headless harness and retune |
| Doubles seat conflict after reconnect | HIGH | Add server-side seat tokens and an ownership table; force a rally-boundary resume; log all seat changes |
| Single campus room overloaded | MEDIUM | Add channels with a cap; add AOI cells on the server; lower presence rate for far avatars |
| Free-tier server asleep at launch | LOW | Move to an always-on instance; add a keep-warm only if the tier cannot be changed |
| Client and server out of sync after deploy | LOW | Add the protocol version check; ask players to refresh; keep old chunks for a cycle |
| Guest progress wiped on iOS | MEDIUM | Ship the export/import code and clear copy; apologise and offer manual recovery where possible |
| Name tags with XSS | LOW | Switch to `textContent` or canvas text; purge the stored names; add server validation |
| Legal objection after launch | HIGH | Geo-block or pause Vietnam access; counsel review; re-enable once the local entity or exemption is confirmed |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| 1. Shuttle tunnelling | P3 | Smash test at 30, 60, 120 Hz display; swept test unit tests |
| 2. Linear damping for shuttle | P3 | Landing-distance harness; clear and drop profiles match design |
| 3. Frame-coupled sim and spiral of death | P0, P3, P6 | Speed identical at 60 and 120 Hz; no burst after tab background |
| 4. Client-authoritative hits | P3 (design), P6 | Server rejects out-of-bounds swings in a test client |
| 5. Projectile lag compensation | P6 | Lag tests at 80, 150, 250 ms; rejected swings logged |
| 6. Vietnam legal exposure | Raise at roadmap; blocking before P7 | Written counsel note in `.planning/` |
| 7. Draw calls and avatar clones | P1, P5 | `renderer.info` budget per phone; 20-avatar test |
| 8. Textures and GLB memory | P0, P1 | Texture memory overlay; five arena visits on iPhone |
| 9. Context loss | P0, P1 | `WEBGL_lose_context` test; real-device background cycle |
| 10. Bloom and DPR | P1 | Frame time with bloom on and off on mid-range phone |
| 11. Shadow cost and look | P1 | Phone screenshot baseline; frame time with shadows on |
| 12. Shader compile hitches | P1, P3 | First-frame time after preset change and arena entry |
| 13. r128 migration look | P0, P1 | Reference-frame diff for day, sunset and night |
| 14. Keyboard focus and IME | P2, P5 | Telex and VNI typing test; no avatar movement while typing |
| 15. Click-to-run and camera input | P2 | Unit tests at 0, 90, 180, 270 degrees; stuck-state timeout |
| 16. Bot fairness and boredom | P4 | Headless tier stats (win rate, rally length, error rate) |
| 17. Doubles bot coordination | P4, P6 | All seat combinations in the test matrix |
| 18. Disconnect and phone lock | P6 | 30-second lock mid-rally; server restart mid-match |
| 19. Scoring and rules | P3, P6 | Rule-state unit tests; per-point logs replayable |
| 20. Localhost-only netcode tests | P6 | Network-conditioned test suite in CI or a documented script |
| 21. Campus O(n²) presence | P5, P7 | 100 to 200 simulated clients; bandwidth per client |
| 22. Room-transition races | P5, P6 | Slow-join, full-room and mid-join drop tests |
| 23. WebSocket head-of-line blocking | P6 | Snapshot inter-arrival time on lossy network |
| 24. Free-tier sleep and always-on | P7 | Cold-start test; deploy-during-match test; cost estimate from traffic model |
| 25. Client and server version drift | P0, P7 | Old tab after deploy; protocol mismatch message |
| 26. iOS storage eviction | P0, P5 | Export/import round trip; copy review |
| 27. iPhone Safari touch and viewport | P1, P2 | Real iPhone, both orientations, toolbar toggling |
| 28. iOS audio unlock | P2 | Sound after background and lock |
| 29. Name abuse and XSS | P5, P6 | Markup in names test; rate-limit test; blocklist review |
| 30. Canvas text and fonts | P1, P5 | Long Vietnamese names on iOS and Android |
| 31. Thermal and Low Power Mode | P1, P7 | 10-minute sustained test; battery at 20 percent |
| 32. Carrying prototype defects | P0, every phase exit | Parity list marked fix, keep or drop |
| 33. CDN and duplicate script loads | P0 | Build fails on unknown class; single THREE import |

---

## Phase-Level Research Flags

Phases likely to need deeper research before planning:
- **P3 (shuttle physics):** Confirm current BWF dimensions and rally-point rules; confirm realistic smash speed range; prototype the swept test.
- **P6 (netcode):** Prototype lag-compensated racket hits against projectile behaviour with a network emulator before committing to the design; decide transport (WebSocket versus unreliable channel) on measured burst data.
- **P7 (hosting):** Re-check current pricing and idle behaviour on the chosen provider; confirm proxy idle timeouts.
- **P6 and P7 (legal):** Written advice on Decree 147/2024 before public launch.
- **P1 and P2 (mobile):** Real-device tests on current iPhones and mid-range Android; these research questions cannot be settled by documentation.

Phases with standard patterns (less research needed): P0 foundation (Vite, npm, versioned protocol), P5 grid AOI (known pattern), P4 fairness tuning (known method, numbers from playtesting).

---

## Sources

**Verified in this run (search results or pages seen):**
- Gaffer On Games, "Fix Your Timestep": https://gafferongames.com/post/fix_your_timestep/
- Gabriel Gambetta, "Fast-Paced Multiplayer" series (architecture, prediction and reconciliation, entity interpolation, lag compensation): https://gabrielgambetta.com/client-side-prediction-server-reconciliation.html , https://gabrielgambetta.com/entity-interpolation.html , https://gabrielgambetta.com/lag-compensation.html
- Valve Developer Wiki, Lag Compensation and Source Multiplayer Networking: https://developer.valvesoftware.com/wiki/Lag_Compensation
- Valve Developer Wiki, Projectiles (TF2 projectile workaround, via search summary): https://developer.valvesoftware.com/wiki/Projectiles
- Colyseus docs, reconnection: https://docs.colyseus.io/room/reconnection
- Colyseus 0.17 release notes (onReconnect): https://colyseus.io/blog/colyseus-017-is-here/
- Rapier JavaScript determinism guide: https://rapier.rs/docs/user_guides/javascript/determinism
- three.js forum, r155 lighting changes: https://discourse.threejs.org/t/updates-to-lighting-in-three-js-r155/53733
- three.js forum, r152 colour management: https://discourse.threejs.org/t/updates-to-color-management-in-three-js-r152/50791
- three.js wiki, migration guide: https://github.com/mrdoob/three.js/wiki/Migration-Guide
- three.js forum, Safari crash reports and memory: https://discourse.threejs.org/t/safari-any-web-browser-crash-on-iphone-when-use-webgl/81629 , https://discourse.threejs.org/t/how-to-free-cpu-side-memory-for-geometry-texture-already-on-gpu/70602
- three.js forum, shadow optimisation: https://discourse.threejs.org/t/how-to-optimize-shadow-rendering-in-three-js-for-better-performance/64681
- three.js forum, 100vh and address bar: https://discourse.threejs.org/t/three-js-canvas-jumps-on-mobile-when-address-bar-hides-shows-100vh-issue/87435
- WebKit Bugzilla, WebGL context lost on buffer upload (iOS 18): https://bugs.webkit.org/show_bug.cgi?id=289601
- WebKit Bugzilla, huge textures not rendered correctly: https://bugs.webkit.org/show_bug.cgi?id=232357
- WebKit Bugzilla, Safari periodically erasing LocalStorage and IndexedDB: https://bugs.webkit.org/show_bug.cgi?id=266559
- Apple Developer Forums, browser memory limit on iOS: https://developer.apple.com/forums/thread/741624
- Safari 13.1 and 7-day script-writable storage cap (Michael Tsai summary): https://mjtsai.com/blog/2020/03/26/safari-13-1-third-party-cookie-blocking-and-7-day-script-writeable-storage/
- Badminton shuttlecock drag study (ICME09): https://www.worldbadminton.com/reference/research/documents/ICME09-FM-17.pdf
- Game Developer, "Analysis: Game AI & Our Cheatin' Hearts" (sports AI fairness): https://www.gamedeveloper.com/game-platforms/analysis-game-ai-our-cheatin-hearts
- GameAIPro, racing AI architecture chapter (time-varying skill): https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter38_An_Architecture_Overview_for_AI_in_Racing_Games.pdf
- DFDL, Vietnam: more requirements on internet service and online information (Decree 147/2024 summary): https://www.dfdl.com/insights/legal-and-tax-updates/vietnam-more-requirements-on-internet-service-and-online-information/
- Tilleke & Gibbins, Vietnam issues new decree governing internet services and online information: https://www.tilleke.com/insights/vietnam-issues-new-decree-governing-internet-services-and-online-information/15/
- Vietnam Briefing, Decree 147/2024: https://www.vietnam-briefing.com/news/vietnams-new-internet-regulation-decree-147-2024.html
- Draco vs meshopt comparison (practitioner blog): https://svilenkovic.com/3d/draco-vs-meshopt
- Kenney and Quaternius licence summaries (third-party, weak): https://licenseorg.com/compare/quaternius-vs-sketchfab , https://app.cinevva.com/guides/game-asset-licenses.html
- Sketchfab community blog on free model licences: https://sketchfab.com/blogs/community/600000-free-3d-models-on-sketchfab

**Training knowledge, not re-checked in this run (verify before relying on them):**
- BWF court dimensions (13.40 m length; singles 5.18 m and doubles 6.10 m widths; net 1.55 m and 1.524 m) and rally-point scoring to 21 with a cap at 30.
- Shuttle mass (about 4.7 to 5.5 g) and skirt diameter (about 6.5 cm).
- Typical smash speeds (commonly cited around 300 km/h).
- iOS Safari: no Vibration API; input font size below 16px causes zoom on focus; orientation lock limited to fullscreen or installed web apps; element fullscreen limited on iPhone; Low Power Mode frame cap; canvas area limits.
- Tailwind Play CDN documented as not for production.
- Phosphor Icons MIT licence.
- `SkeletonUtils.clone` requirement for skinned meshes.
- Home-screen web app storage separate from Safari storage.
- TCP head-of-line blocking over WebSocket.

**Search quality notes:** Most three.js iOS findings are forum threads and WebKit bug reports, not official documentation. The legal reading relies on law-firm summaries of a decree that was not read in the original Vietnamese text. Provider pricing and free-tier terms were read from search summaries and change often.
