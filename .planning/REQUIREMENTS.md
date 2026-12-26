# Requirements: Racket Campus 3D — Đà Nẵng Edition

**Defined:** 2026-11-15
**Core Value:** The Đà Nẵng world must look beautiful and feel good to be in.

## v1 Requirements

Requirements for the first public release. Each maps to roadmap phases.

### Foundation

- [x] **FND-01**: The game runs from a modular project (client, server, shared simulation) with a one-command dev server and production build
- [ ] **FND-02**: Game speed is identical on 60 Hz and 120 Hz displays, and does not jump after the tab is backgrounded
- [x] **FND-03**: Every third-party 3D asset has a recorded licence, and a credits screen lists them
- [x] **FND-04**: The whole interface is in Vietnamese

### World

- [x] **WLD-01**: Player can walk the rebuilt campus with everything from the prototype present: plaza, fountain with trophy, two gates, fence, three arenas, two snack stalls, trees
- [x] **WLD-02**: The Đà Nẵng backdrop is present: two roads with moving cars, Sông Hàn with cruise boats, Cầu Rồng breathing fire, five named towers, Sun Wheel — with Cầu Rồng and the Sun Wheel rebuilt at visibly higher detail
- [ ] **WLD-03**: The world looks clearly better than the prototype: modelled props, soft shadows across the campus, reflective water, tuned lighting
- [x] **WLD-04**: Player can switch between day, sunset and night, and each changes the sky, light colour, sun position and building lights
- [x] **WLD-05**: Player cannot walk through buildings, trees, stalls, fences or other solid objects, and cannot leave the playable area
- [x] **WLD-06**: Player can tap the minimap or a world label to run there, from any camera angle, without getting stuck or losing control
- [x] **WLD-07**: Pickleball and bóng bàn arenas are visible in the campus and show "sắp ra mắt" when approached
- [x] **WLD-08**: Player can buy snacks with coins for a timed speed or jump buff that applies in the campus only, never in matches

### Avatar

- [x] **AVT-01**: Player's character is a modelled, animated chibi (idle, run, jump)
- [x] **AVT-02**: Player can choose from at least four working hair or hat styles
- [x] **AVT-03**: Player can choose from at least four distinct face expressions, and characters blink
- [x] **AVT-04**: Player can choose a shirt colour
- [x] **AVT-05**: Player can set a nickname, shown as a name tag above their character; every player and NPC has a name tag
- [x] **AVT-06**: The avatar looks the same in the studio preview, the campus, matches, and on other players' screens

### Controls and Devices

- [x] **CTL-01**: Player can do everything with keyboard and mouse on desktop
- [ ] **CTL-02**: Player can do everything in the campus on a phone: joystick to move, drag to turn the camera, buttons to jump and interact
- [ ] **CTL-03**: Player can play a full match on a phone with a swing control and shot buttons
- [x] **CTL-04**: Typing a nickname, including with Telex or VNI input, never moves the character or triggers game actions
- [ ] **CTL-05**: On phones the game asks for landscape, and does not zoom, scroll or select text by accident
- [ ] **CTL-06**: The game stays playable (30 fps or better) on a mid-range phone by lowering visual detail automatically
- [ ] **CTL-07**: The game recovers without a manual reload after the browser drops the graphics context or the tab is backgrounded

### Match (Cầu Lông)

- [x] **MAT-01**: Player can enter the cầu lông arena and start a match on a regulation-size court; the racket appears in the character's hand only inside a match
- [x] **MAT-02**: The shuttle flies like a shuttle — fast off the racket, slowing sharply, dropping steeply — and never passes through a racket or the net
- [x] **MAT-03**: Player can serve, and hit clears, drops and smashes including a jump smash
- [x] **MAT-04**: The match follows the rules: service court by score, service faults, shuttle out, shuttle into the net, correct line calls
- [x] **MAT-05**: Matches are scored best of three games to 15, win by 2, capped at 21, with a scoreboard and server indicator
- [x] **MAT-06**: Player can choose singles (1v1) or doubles (2v2), with doubles service rotation
- [x] **MAT-07**: Player can pause or forfeit, and sees a results screen with rematch and return to campus
- [x] **MAT-08**: The first match starts with a short guide that can be skipped
- [x] **MAT-09**: Player can use a practice court to hit freely with no scoring
- [x] **MAT-10**: Player earns coins for finishing matches

### Bots

- [ ] **BOT-01**: Player can choose a bot level — Dễ, Vừa or Khó — where Dễ is beatable by a newcomer and Khó is a real challenge
- [x] **BOT-02**: Bots move and hit under the same limits as players and make believable mistakes
- [x] **BOT-03**: In doubles, bots can play as the player's partner and as opponents without fighting each other for the shuttle
- [x] **BOT-04**: Bots fill empty seats and are always labelled as bots

### Online

- [x] **ONL-01**: Player sees other online players moving around the campus in real time, with their avatars and name tags
- [x] **ONL-02**: Player can see how many people are online; the campus splits into channels when one gets full
- [x] **ONL-03**: If the game server cannot be reached, the campus and bot matches still work
- [ ] **ONL-04**: Player can see a live list of rooms in the arena lobby, create a singles or doubles room, and join from the list or with a room code
- [ ] **ONL-05**: Player can use quick match to find opponents; labelled bots fill remaining seats after a short wait
- [ ] **ONL-06**: Players ready up before a countdown starts; nobody can join a match in progress
- [ ] **ONL-07**: An online match stays in sync for all players and remains playable at 150 ms latency; the server decides hits and score
- [ ] **ONL-08**: If a player disconnects mid-match, the match ends cleanly: the other side wins in singles, a labelled bot takes the seat in doubles
- [x] **ONL-09**: Nicknames are limited in length and filtered for offensive words before other players see them

### Guest Play

- [x] **GST-01**: A new visitor can be walking the campus within about 30 seconds, with no sign-up and an optional nickname
- [x] **GST-02**: Avatar and coins are saved in the browser and restored on the next visit
- [x] **GST-03**: Player can export a code and import it on any device to restore their avatar and coins, with a clear note that guest data lives in the browser

### Launch

- [ ] **LNC-01**: The game is reachable at a public HTTPS address, with an always-on game server
- [ ] **LNC-02**: The server handles 100 concurrent players in a load test
- [x] **LNC-03**: A player with an old tab open after an update is asked to refresh instead of seeing errors
- [ ] **LNC-04**: A written note on Vietnam's online-game rules (Decree 147/2024) is on file before the game is publicly announced

## v2 Requirements

Deferred to a later release. Tracked but not in the current roadmap.

### World and Avatar

- **WLD-20**: Night fireworks over Sông Hàn
- **WLD-21**: Ambient life — walking NPCs, animated fountain water, petals and fireflies
- **CTL-20**: Player-facing graphics quality setting (low / medium / high)
- **AVT-20**: Đà Nẵng-themed cosmetics unlocked with coins

### Match and Online

- **MAT-20**: Shot-quality feedback (perfect / good / late) on each hit
- **MAT-21**: Net shot and further shot types
- **MAT-22**: Classic games-to-21 scoring as a room option
- **ONL-20**: Reconnect grace period that lets a dropped player rejoin their match
- **ONL-21**: Preset emotes and phrases in the campus
- **ONL-22**: Court-side spectators

### Platform

- **PLT-20**: Pickleball gameplay
- **PLT-21**: Bóng bàn gameplay
- **PLT-22**: Accounts, cross-device progress, match history, leaderboards
- **PLT-23**: English interface

## Out of Scope

| Feature | Reason |
|---------|--------|
| Free-text chat | Moderation burden and legal exposure for a public game without accounts |
| Ranked play / ELO | Needs accounts |
| Joining a match in progress | Breaks fairness and match state |
| Snack buffs inside matches | Unfair online; campus-only by decision |
| Realistic spin, string tension, stamina, injuries | Casual game; adds tuning cost without fun |
| Paid items, loot boxes, monetisation | Not part of this release; adds legal exposure |
| Native mobile apps | The browser version covers phones |
| Commissioned or custom 3D art | Free/CC0 assets only; landmarks built procedurally |
| WebGPU renderer | Not available on enough phones yet |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| FND-01 | Phase 1 | Complete |
| FND-02 | Phase 1 | Pending |
| FND-03 | Phase 2 | Complete |
| FND-04 | Phase 1 | Complete |
| WLD-01 | Phase 1 | Complete |
| WLD-02 | Phase 2 | Complete |
| WLD-03 | Phase 2 | Pending |
| WLD-04 | Phase 2 | Complete |
| WLD-05 | Phase 1 | Complete |
| WLD-06 | Phase 1 | Complete |
| WLD-07 | Phase 1 | Complete |
| WLD-08 | Phase 3 | Complete |
| AVT-01 | Phase 2 | Complete |
| AVT-02 | Phase 2 | Complete |
| AVT-03 | Phase 2 | Complete |
| AVT-04 | Phase 2 | Complete |
| AVT-05 | Phase 2 | Complete |
| AVT-06 | Phase 4 | Complete |
| CTL-01 | Phase 3 | Complete |
| CTL-02 | Phase 1 | Pending |
| CTL-03 | Phase 3 | Pending |
| CTL-04 | Phase 2 | Complete |
| CTL-05 | Phase 1 | Pending |
| CTL-06 | Phase 2 | Pending |
| CTL-07 | Phase 1 | Pending |
| MAT-01 | Phase 3 | Complete |
| MAT-02 | Phase 3 | Complete |
| MAT-03 | Phase 3 | Complete |
| MAT-04 | Phase 3 | Complete |
| MAT-05 | Phase 3 | Complete |
| MAT-06 | Phase 3 | Complete |
| MAT-07 | Phase 3 | Complete |
| MAT-08 | Phase 3 | Complete |
| MAT-09 | Phase 3 | Complete |
| MAT-10 | Phase 3 | Complete |
| BOT-01 | Phase 3 | Pending |
| BOT-02 | Phase 3 | Complete |
| BOT-03 | Phase 3 | Complete |
| BOT-04 | Phase 3 | Complete |
| ONL-01 | Phase 4 | Complete |
| ONL-02 | Phase 4 | Complete |
| ONL-03 | Phase 4 | Complete |
| ONL-04 | Phase 5 | Pending |
| ONL-05 | Phase 5 | Pending |
| ONL-06 | Phase 5 | Pending |
| ONL-07 | Phase 5 | Pending |
| ONL-08 | Phase 5 | Pending |
| ONL-09 | Phase 4 | Complete |
| GST-01 | Phase 2 | Complete |
| GST-02 | Phase 2 | Complete |
| GST-03 | Phase 2 | Complete |
| LNC-01 | Phase 4 | Pending |
| LNC-02 | Phase 5 | Pending |
| LNC-03 | Phase 4 | Complete |
| LNC-04 | Phase 5 | Pending |

**Coverage:**
- v1 requirements: 55 total
- Mapped to phases: 55
- Unmapped: 0 ✓

---
*Requirements defined: 2026-11-15*
*Last updated: 2026-12-24 after roadmap creation*
