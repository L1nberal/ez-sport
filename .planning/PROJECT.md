# Racket Campus 3D — Đà Nẵng Edition

## What This Is

A public, browser-based 3D racket-sports game set in a stylised chibi version of central Đà Nẵng
(Sông Hàn, Cầu Rồng, Sun Wheel, Bạch Đằng street). Players walk around a shared campus as a
customisable chibi avatar, see other online players there in real time, and enter arenas to play
matches against a bot or against other people. The first release ships cầu lông (badminton);
pickleball and bóng bàn (table tennis) follow on the same foundation.

## Core Value

The Đà Nẵng world must look beautiful and feel good to be in — it is the reason someone opens the
game and stays. When trade-offs arise, the look and feel of the 3D world and its UI wins.

## Requirements

### Validated

<!-- Exists and works in the single-file prototype (original-code/). Must survive the rebuild. -->

- ✓ Fenced campus with two gates, central plaza, fountain with rotating trophy — prototype
- ✓ Three arena buildings (cầu lông, pickleball, bóng bàn) with glowing trigger zones — prototype
- ✓ Đà Nẵng backdrop: two roads with moving cars, Sông Hàn with cruise boats, Cầu Rồng with fire, five named towers, Sun Wheel — prototype
- ✓ Chibi avatar with WASD movement, jump, drag-to-orbit camera, limb animation, collision — prototype
- ✓ HUD, minimap, trigger banner (`F` to interact), toast notifications — prototype
- ✓ Arena lobby modal with room list, 1v1/2v2 selector, "play vs bot" and "create room" buttons (UI only) — prototype
- ✓ Character studio: name, face expression (happy / wink / cool), shirt colour — prototype
- ✓ Two snack stalls (cá viên chiên, trà tắc) selling speed and jump buffs for coins — prototype
- ✓ Vietnamese-language UI with glassmorphism style — prototype

### Active

<!-- Scope for the first public release. Hypotheses until shipped. -->

- [ ] Rebuild the prototype as a maintainable, modular project that can be built and deployed
- [ ] The Đà Nẵng world looks beautiful: modelled characters and key landmarks (Cầu Rồng, Sun Wheel) from free/CC0 libraries, the rest procedural, with proper lighting, shadows and water
- [ ] Day, sunset and night presets fully change the sky, light and mood; night has fireworks
- [ ] Finish the half-built customisation: hair styles, "determined" face, blinking, name tags above characters
- [ ] Fix prototype defects: click-to-run getting stuck and steering wrong, frame-rate-dependent speed, no world boundary, static FPS counter
- [ ] Works on desktop (keyboard and mouse) and phones (touch controls), with acceptable performance on mid-range phones
- [ ] Cầu lông match against a bot: court, racket, shuttle flight with heavy drag, clear / drop / jump smash, scoring, exit back to campus
- [ ] Cầu lông singles (1v1) and doubles (2v2), with bots filling empty seats
- [ ] Shared live campus: everyone online appears as a chibi in the same campus in real time
- [ ] Online cầu lông: create or join a room from the arena lobby and play a synchronised match
- [ ] Guest play: choose a nickname and play; avatar and coins saved in the browser
- [ ] Publicly reachable deployment (static site plus game server)

### Out of Scope

- Pickleball and bóng bàn gameplay — deferred to later releases; arenas stay in the campus as "coming soon"
- Accounts and sign-in — guest play first; the design must leave room to add accounts later
- Cross-device progress, match history, leaderboards — depend on accounts
- Real-money purchases or monetisation — not part of the first release
- Native mobile apps — the browser version covers phones
- Custom-made or commissioned 3D art — free/CC0 models only for now

## Context

**Starting point.** One 1,506-line file, `original-code/racket_campus_3d_ui_design_system.html`
(HTML + Tailwind CDN + Three.js r128 + UnrealBloom + Phosphor Icons), produced by a previous AI
tool. It is a walkable lobby only. `startBotMatch()`, `createOnlineRoom()` and
`joinExistingRoom()` are toast-only stubs. All textures are generated with 2D canvas, so there
are no asset files. The file is kept untouched as a reference; new code lives elsewhere.

**Handoff doc.** `docs/t_i_li_u_b_n_giao_d_n_claude_code_handoff.md` describes the intended
design and Phases 3–5 mechanics (shuttle drag, pickleball kitchen and two-bounce rules, Magnus
spin). It overstates what the prototype does and uses wrong file names (`index.html`,
`PROJECT_HANDOFF.md`). Treat it as design intent, not as a description of the code.

**Known gaps between doc and prototype.**
- Time-of-day switching changes only fog colour, light intensity and bloom; sky, light colour and sun position never change; no fireworks.
- Hair-style buttons only show a toast; "determined" face equals "happy"; no blinking.
- Name change updates the HUD only; there are no name tags in 3D.
- Fountain has no water animation; petals/fireflies function is empty.
- Lobby NPCs are static; the room list is hard-coded; snack buffs never expire.

**Known defects in the prototype.**
- Click-to-run (minimap and world labels) overrides WASD until arrival and can stick forever on the fountain.
- Click-to-run adds the camera angle to a world-space direction, so it steers wrong after the camera is rotated.
- `dt` is fixed at 0.016, so game speed doubles on 120 Hz displays.
- No boundary outside the two gates; trees, NPCs, cars and towers have no colliders.
- Circular colliders on rectangular buildings; pickleball court is fully blocked.
- `three.min.js` loaded twice; `w-88` is not a Tailwind class; default shadow frustum; no touch input.

**Design rule carried over from the prototype.** Characters do not carry a racket in the campus;
the racket appears in the hand only inside a match.

**Audience.** The general public, Vietnamese-speaking first, many on phones.

## Constraints

- **Platform**: Runs in a browser with no install, on desktop and phones — it is a public link-and-play game
- **Performance**: Must stay playable on mid-range phones — the world's look cannot come at the cost of an unusable frame rate there
- **Assets**: Free/CC0-licensed 3D models only, with licences recorded — public release, no art budget
- **Tech stack**: Three.js is the incumbent renderer; everything else (build tool, physics, networking, hosting) is open and to be chosen by research — earlier suggestions of Vite, Rapier and Colyseus were ideas, not decisions
- **Identity**: No user accounts in the first release — but nothing in the design may block adding them
- **Language**: Vietnamese UI — matches the prototype and the audience
- **Hosting**: No provider chosen; low running cost preferred — decide when the online phase is planned

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| First release ships one sport (cầu lông) in both bot and online modes | A complete vertical slice proves physics, AI, netcode and deployment before repeating for two more sports | — Pending |
| Singles and doubles both in the first release | Wanted from the start; bots fill empty seats | — Pending |
| Shared live campus rather than a private lobby | The world is the core value; other players make it feel alive | — Pending |
| Desktop and phones from the first release | Public audience arrives largely on phones | — Pending |
| Mixed art: modelled characters and key landmarks, procedural for the rest | Closer to the Nintendo Switch Sports look without sourcing a full asset set | — Pending |
| Free/CC0 model libraries as the asset source | No art budget; can be replaced per asset later | — Pending |
| Guest play now, accounts later | Lowest friction for a public game; avoids a user database in v1 | — Pending |
| Keep `original-code/` untouched as reference; rebuild in a modular project | A 1,500-line single file cannot absorb match gameplay and networking | — Pending |
| Stack suggestions in the handoff doc are not binding | Confirmed by the owner; research decides | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-11-15 after initialization*
