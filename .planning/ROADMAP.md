# Roadmap: Racket Campus 3D — Đà Nẵng Edition

## Overview

The prototype is rebuilt as a modular game in five playable steps. First the campus becomes
walkable on desktop and phone with the prototype's defects gone. Then it becomes beautiful and
personal: the Đà Nẵng backdrop, lighting, and a customisable chibi that is remembered between
visits. Next comes cầu lông against bots, which proves the match itself without any network.
The campus then goes live on a public server with other players in it, and finally cầu lông is
playable online and the game passes its launch checks.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

- [ ] **Phase 1: Walkable Campus** - The rebuilt campus runs from a modular project and is solid to move around in, on desktop and phone
- [ ] **Phase 2: Beautiful Đà Nẵng and Your Chibi** - The world gets its full look, and players get a customisable avatar that is saved
- [ ] **Phase 3: Cầu Lông Against Bots** - Complete singles and doubles matches offline, with three bot levels and coins to earn
- [ ] **Phase 4: Live Shared Campus** - The game is on a public address and players see each other in the campus
- [ ] **Phase 5: Online Matches and Launch** - Players meet in rooms, play synchronised matches, and the game is ready to announce

## Phase Details

### Phase 1: Walkable Campus
**Goal**: A player can explore the whole rebuilt campus on desktop or phone, and movement feels right everywhere
**Depends on**: Nothing (first phase)
**Requirements**: FND-01, FND-02, FND-04, WLD-01, WLD-05, WLD-06, WLD-07, CTL-02, CTL-05, CTL-07
**Success Criteria** (what must be TRUE):
  1. One command starts the game for development and one builds it for production, and the campus contains everything the prototype had (plaza, fountain, gates, fence, arenas, stalls, trees), with all text in Vietnamese
  2. Player moves at the same speed on 60 Hz and 120 Hz displays, and returning to a backgrounded tab causes no jump and needs no reload, even if the graphics context was lost
  3. Player cannot walk through any solid object or leave the playable area, and tapping the minimap or a world label runs there from any camera angle without getting stuck or losing control
  4. On a real phone, held in landscape, player can move, turn the camera, jump and interact by touch, with no accidental zoom, scroll or text selection
  5. Approaching the pickleball or bóng bàn arena shows "sắp ra mắt"
**Plans**: 4/5 plans executed
**UI hint**: yes

Plans:
**Wave 1**
- [x] 01-01: Project workspaces, one-command scripts, prototype baseline and parity list

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 01-02: Tested movement, collision and click-to-run logic

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 01-03: The campus in 3D with smooth camera and animated chibi

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 01-04: Vietnamese HUD, minimap, labels and coming-soon panels

**Wave 5** *(blocked on Wave 4 completion)*
- [ ] 01-05: Touch controls, recovery and real-phone check

Notes:
- Before porting, capture reference screenshots of the prototype and list what to fix, keep or drop; port behaviour, not code.
- Record frame rate and draw calls on a mid-range phone here, before the art grows in Phase 2.
- The avatar may be a placeholder until Phase 2.

### Phase 2: Beautiful Đà Nẵng and Your Chibi
**Goal**: The world is a place people want to be in, and each player has their own chibi that is still there next time
**Depends on**: Phase 1
**Requirements**: FND-03, WLD-02, WLD-03, WLD-04, AVT-01, AVT-02, AVT-03, AVT-04, AVT-05, CTL-04, CTL-06, GST-01, GST-02, GST-03
**Success Criteria** (what must be TRUE):
  1. Side by side with the prototype screenshots, the world looks clearly better: soft shadows, reflective water, modelled props, and visibly more detailed Cầu Rồng and Sun Wheel in the full Đà Nẵng backdrop
  2. Switching between day, sunset and night changes the sky, light colour, sun position and building lights
  3. Player can give an animated chibi a hair or hat style, face, shirt colour and nickname; characters blink and carry name tags, and typing the nickname with Telex or VNI never moves the character
  4. A new visitor is walking the campus within about 30 seconds without signing up; avatar and coins return on the next visit, and an exported code restores them on another device
  5. The finished world holds 30 fps or better on a mid-range phone by lowering detail automatically, and a credits screen lists every third-party 3D asset with its licence
**Plans**: 6/7 plans executed

Plans:
- [x] 02-01-PLAN.md — Day, sunset and night
- [x] 02-02-PLAN.md — River with reflections, streets and skyline (needs a phone measurement first, or the owner's OK to go on without one)
- [x] 02-03-PLAN.md — Cầu Rồng and the Sun Wheel
- [x] 02-04-PLAN.md — Traffic, boats, props and credits (asks before downloading free models)
- [x] 02-05-PLAN.md — The new chibi: hair, faces, blinking and name tags
- [x] 02-06-PLAN.md — Character studio, Vietnamese typing, saving and transfer code
- [ ] 02-07-PLAN.md — Automatic detail, polish and owner's phone check

**UI hint**: yes

Notes:
- No CC0 model exists for Cầu Rồng or the Sun Wheel, so both are built procedurally.
- Saved data carries a version number, and nothing in it may block adding accounts later.

### Phase 3: Cầu Lông Against Bots
**Goal**: A player can walk into the cầu lông arena and enjoy a complete match, alone or with a bot partner, without a server
**Depends on**: Phase 2
**Requirements**: MAT-01, MAT-02, MAT-03, MAT-04, MAT-05, MAT-06, MAT-07, MAT-08, MAT-09, MAT-10, BOT-01, BOT-02, BOT-03, BOT-04, CTL-01, CTL-03, WLD-08
**Success Criteria** (what must be TRUE):
  1. Player can serve, clear, drop, smash and jump smash on a regulation-size court; the shuttle leaves fast, slows sharply and drops steeply, and never passes through a racket or the net
  2. Player can finish a singles or doubles match with correct serving, faults, line calls and scoring (best of three to 15, win by 2, cap 21), then rematch or return to campus; pause and forfeit also work
  3. A newcomer can beat Dễ, Khó is a real challenge, and in doubles labelled bots play as partner and opponents without fighting over the shuttle
  4. A first-time player gets a short guide they can skip, and can hit freely on a practice court; full matches are playable with keyboard and mouse, and on a phone with touch controls
  5. Finishing a match earns coins, which buy timed speed or jump snacks that work in the campus and have no effect in a match
**Plans**: 7/8 plans executed

Plans:
- [x] 03-01-PLAN.md — Court, shuttle flight, shots and scoring rules
- [x] 03-02-PLAN.md — The match itself: serving, hitting, faults
- [x] 03-03-PLAN.md — The hall, the racket and a practice court (computer and phone)
- [x] 03-04-PLAN.md — Bots in three levels
- [x] 03-05-PLAN.md — A complete singles match: lobby, score, pause, results, guide, coins
- [x] 03-06-PLAN.md — Doubles with bot partner and opponents
- [x] 03-07-PLAN.md — Snacks for coins
- [ ] 03-08-PLAN.md — Effects, polish and the owner plays

**UI hint**: yes

Notes:
- The match rules and physics live in the shared simulation, with no rendering or network code, so Phase 5 can run the same code on the server.
- Bots use the same input path as players.
- Verify court dimensions and the 3x15 rule text against BWF sources during planning.

### Phase 4: Live Shared Campus
**Goal**: Anyone with the link can open the game and see other people in the campus
**Depends on**: Phase 2
**Requirements**: ONL-01, ONL-02, ONL-03, ONL-09, AVT-06, LNC-01, LNC-03
**Success Criteria** (what must be TRUE):
  1. The game opens at a public HTTPS address, backed by a game server that stays on
  2. Two people on different devices see each other move smoothly in real time, with the right name tags and the same avatar as in the studio
  3. Player can see how many people are online, and a full campus opens another channel
  4. With the game server unreachable, the campus still works alone, as do bot matches once Phase 3 is in
  5. Overlong or offensive nicknames never reach other players, and a player with an old tab open after an update is asked to refresh
**Plans**: 4/7 plans executed

Plans:
- [x] 04-01-PLAN.md — The game server: messages, names, channels, limits
- [x] 04-02-PLAN.md — The line to the server, smooth positions, playing alone
- [x] 04-03-PLAN.md — Other people in the campus
- [x] 04-04-PLAN.md — Channels, to the hall and back, names
- [ ] 04-05-PLAN.md — Old tabs and polite restarts
- [ ] 04-06-PLAN.md — Load, bad networks, ready for the hosts
- [ ] 04-07-PLAN.md — Going public, with the owner

**UI hint**: yes

Notes:
- Does not need Phase 3, so the two may overlap.
- Choose hosting while planning this phase, using delay measured from Đà Nẵng and running cost.
- The address is reachable but must not be announced until Phase 5's legal note is on file.
- AVT-06 also covers matches: confirm it there once Phase 3 is in.

### Phase 5: Online Matches and Launch
**Goal**: Players can find each other and play fair, synchronised cầu lông, and the game is ready to announce
**Depends on**: Phase 3, Phase 4
**Requirements**: ONL-04, ONL-05, ONL-06, ONL-07, ONL-08, LNC-02, LNC-04
**Success Criteria** (what must be TRUE):
  1. Player can see live rooms in the arena lobby, create a singles or doubles room, and join from the list or with a code
  2. Quick match finds opponents or fills seats with labelled bots after a short wait; everyone readies up before the countdown, and nobody can join a match in progress
  3. At 150 ms latency an online match stays playable, and all players see the same score and rally results, decided by the server
  4. When a player disconnects, the other side wins in singles and a labelled bot takes the seat in doubles
  5. The server handles 100 concurrent players in a load test, and the written note on Decree 147/2024 is on file before any announcement
**Plans**: TBD
**UI hint**: yes

Notes:
- Highest technical uncertainty: start with a prototype of server-decided hits under simulated delay, jitter and packet loss.
- The legal note has a long lead time. Start it during Phase 1, not here.

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5. Phases 3 and 4 may overlap.

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Walkable Campus | 4/5 | In Progress | - |
| 2. Beautiful Đà Nẵng and Your Chibi | 6/7 | In Progress | - |
| 3. Cầu Lông Against Bots | 7/8 | In Progress | - |
| 4. Live Shared Campus | 4/7 | In Progress | - |
| 5. Online Matches and Launch | 0/TBD | Not started | - |
