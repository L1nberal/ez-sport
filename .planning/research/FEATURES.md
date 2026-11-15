# Feature Research

**Domain:** Public browser-based 3D casual racket-sports game with a shared live social lobby (Đà Nẵng campus), badminton (cầu lông) matches vs bot and online (singles and doubles), desktop and mobile browsers, guest play
**Researched:** 2026-11-15
**Confidence:** MEDIUM overall. Scoring and service rules are cross-checked against official BWF material (HIGH for current rules, MEDIUM for the 2027 change because it was confirmed through a BWF news item and the official Laws page, not read in full). Switch Sports, Rematch and Badminton Clash findings come from reviews and guides (MEDIUM/LOW). Mobile control and netcode guidance is thin on sources and is flagged where it is inferred. Anything marked "training knowledge" was not verified in this session.

## How to read this document

- **Table stakes** are what a player assumes exists. Missing one makes the game feel broken or unfinished. They do not earn credit when present.
- **Differentiators** are where this game can stand out. They are chosen to serve the Core Value in PROJECT.md: the Đà Nẵng world must look beautiful and feel good to be in.
- **Anti-features** are things that look good on paper but would hurt this release. They are listed so they are not quietly re-added later.
- **Complexity** is LOW / MEDIUM / HIGH for implementation effort within this project's constraints (free/CC0 assets, mid-range phones, no accounts, no art budget).

Priority tags used in the MVP sections: **v1** (first public release), **v1.x** (after the first release proves itself), **v2+** (later milestones, including pickleball and bóng bàn).

---

## Feature Landscape

### Table Stakes: Shared Lobby World (Campus)

Features players assume a "living" browser lobby has.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Smooth movement with keyboard (WASD/arrows) and touch joystick, frame-rate independent | Any movement stutter or 120 Hz speed-up makes the world feel cheap; prototype defect list already flags this | LOW | Fixed `dt` must go. Speed must not depend on display refresh rate. |
| Other players visible in the same campus, moving in near real time | This is the stated core of the shared-world promise. An empty campus is a single-player game with a wrapper | HIGH | Needs a server, a presence model, and position interpolation for remote avatars. Send low-rate state (about 10 to 20 Hz) and interpolate, not per-frame. |
| Name tags above avatars | Players need to know who is who; PROJECT.md already lists this as scope | LOW | Reuse the nickname from guest onboarding. Limit length and sanitise. |
| Join / leave awareness (a visible count of players online, optional soft toast on join) | Users need proof the world is alive, especially when it is quiet | LOW | Keep toasts sparse; a player count is enough. |
| Clear interaction prompt for arenas and stalls (tap or `F`) | Users must discover what is interactive in a world with many things to look at | LOW | Prototype already has the trigger banner. Make it work for touch without a keyboard. |
| Collision and a world boundary (no walking off the map, trees and NPCs block) | Prototype defects; players will immediately test edges and get stuck | MEDIUM | Circular colliders on rectangular buildings are a known bug; replace with box/AABB colliders. |
| Minimap and a working "go to" action that does not hijack WASD | Navigation in a large world; prototype's click-to-run sticks and steers wrong after camera rotation | MEDIUM | Fix the bugs listed in PROJECT.md before adding more navigation. |
| Graphics quality setting, with an automatic default on phones | A public web game on mid-range phones dies on frame rate, which is worse than any visual compromise | MEDIUM | Scale shadow resolution, bloom, draw distance and particle count. Default low on detected phones, with a manual override. |
| Quick, rate-limited expression (emote or wave wheel, chat bubble from a preset list) | Shared social spaces in browsers (Gather-style presence and emotes) set this expectation. It gives a social channel without a moderation burden | MEDIUM | Preset phrases and emotes only in v1 (see anti-features for free-text chat). |
| Persistent avatar and nickname on the same browser (guest storage) | Users expect to return and find their character | LOW | `localStorage` for v1. Design the stored record so it can be moved to an account later. |

### Table Stakes: Avatar Customisation

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Body colours and shirt colour (already in prototype) | Minimum identity expression | LOW | Already built; keep. |
| Several hair styles, and a small set of faces with blink | Prototype lists these as unfinished; a "determined" face that equals "happy" will read as a broken feature | MEDIUM | Ship 4 to 6 hairs and 4 to 6 faces; quality beats count. Blink is a cheap animation. |
| Live preview that updates on every change | Customisers without instant preview feel broken | LOW | Preview in the same 3D scene as the campus avatar. |
| Same avatar appearance in the campus, in the lobby, and in match | Players recognise themselves; mismatch looks like a bug | MEDIUM | The racket appears only in a match (prototype design rule). Keep avatar data as one shared definition. |
| Save on device, with no account required | Guest-first release | LOW | Warn that clearing browser data erases the avatar (see onboarding). |

### Table Stakes: Badminton Match Gameplay

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Correct court geometry and line-based in/out calls | Cầu lông players in Vietnam know the court; wrong lines are noticed immediately | MEDIUM | Use real singles and doubles court dimensions, with the doubles alleys shown in doubles only. |
| Shuttle flight with strong air drag (floaty, decelerating, falls steeply) | The shuttle is the single feature that makes badminton feel like badminton. Switch Sports leans on a floaty shuttle that gives timing leeway | MEDIUM | Tune drag and gravity together; playtest with people who play real cầu lông. Keep the physics model simple: drag + gravity + hit impulse + net collision. |
| Swing-to-hit with a timing window and visual feedback on the hit quality | Players need to know whether a hit was good. Switch Sports shows trail colour on timing quality | MEDIUM | Timing window is the core skill. Feedback can be a colour arc or a short "perfect" text. |
| Core shot set: normal return, clear (high, deep), drop (short, soft), smash (steep, fast), and serve | Without these, the sport is a rally bot, not a game. These are the four shots players name first | MEDIUM | Each needs a distinct trajectory and a distinct input (see mobile section). Net shot is a v1.x addition. |
| Serve with rule-compliant mechanics: diagonal service court, serve below waist height, shuttle into the receiver's service court, no spin | Players in this audience will notice an illegal serve. The 1.15 m fixed-height rule is official BWF (Law 9.1.6) | MEDIUM | The serve is a deliberate action, not an auto-rally. Show the server and the receiving court. |
| Rally-point scoring, correct service-court choice by score parity | This is the rule set players know. Server serves from the right court on zero or even score, left on odd. In doubles, the serving side's score decides | MEDIUM | See the scoring section below. Must be a config, not hard-coded. |
| Match length and format options (for example, one game to 11, one game to 21, best of three to 21) | Casual players want 2 to 5 minute matches; purists want full format. Badminton Clash-style matches run about 1 to 2 minutes | LOW | Ship a "quick" preset and an "official" preset. |
| Fault rules: net, out, double hit, serve fault, shuttle hitting the ground | Minimum set for a match to end on a legitimate call | MEDIUM | Visible call text (for example "Lưới", "Ra ngoài") and a short pause before the next serve. |
| Score HUD, server indicator, game and match result screen | Users need to know the score and who serves | LOW | Show who serves, and whether the serve is from the left or right court. |
| Bot opponent in singles, with at least three difficulty levels | Solo play is the default entry point; the prototype already promises "play vs bot" | HIGH | See bot section. The bot must return serves, make shot choices, and sometimes miss. |
| Bot partner in doubles, and bots filling empty seats | PROJECT.md requirement; doubles with an empty seat is unplayable | HIGH | Bot partner must cover court with a simple zone model and not stand still. |
| Pause or forfeit with confirmation; return to campus | Users expect a way out that is not closing the tab | LOW | Forfeit must count as a loss for bot matches and a clean exit for online. |
| Rematch from the results screen (same opponents or same room) | Users expect rapid repetition. Rematch (2025 game) drew criticism for sending players back to the main menu after every match | LOW | "Rematch" and "Back to campus" side by side on the results screen. |

### Table Stakes: Matchmaking, Rooms, and Lobby Flow

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Arena lobby with a live room list (replacing the hard-coded list), filtered by singles or doubles | The prototype's modal shows the expected layout; the list must reflect real rooms | MEDIUM | Show seats filled (for example 1/2, 2/4), mode, and host name. |
| Create room and join room, with a room code | Without accounts, sharing a code or link is the only reliable way to play with a friend | MEDIUM | Short alphanumeric code. Share via copy link or native share on mobile. |
| Quick match: join an open compatible room or create one, then fill empty seats with bots after a short wait | This is how casual games avoid empty lobbies. Battlefield 6 and similar titles fill slots with bots and replace them when humans arrive | HIGH | Bot fill should begin after about 10 to 20 seconds (an assumption to tune). |
| Bots always labelled as bots in the player list | Players resent silent bot fill (Marvel Rivals and Badminton Clash user complaints) | LOW | A "BOT" tag on the seat is enough. |
| Ready-up and countdown before a match starts; host can start, add a bot, or kick | Users expect control over who plays and when | MEDIUM | Host transfer when the host leaves. |
| Joining rules: only before the match starts | A mid-match join gives the new player a deficit. Awesomenauts' bot-start design failed partly for this reason | LOW | Anti-feature for mid-match joins; see below. |
| Handling of disconnects: seat held for a short grace period, then a bot takes the seat | Without this, a dropped Wi-Fi connection ends someone else's match | MEDIUM | Grace period of about 20 to 30 seconds (assumption; tune with playtests). Reconnecting player rejoins the lobby if the match is over. |
| Clean leave and back-out at every stage | Users expect a way out of any screen | LOW | |

### Table Stakes: Mobile Controls

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| On-screen movement joystick on the left thumb, floating (appears where the thumb lands), with dead zone and clamped radius | Standard pattern for mobile action games; a fixed joystick in the wrong place is the common complaint | MEDIUM | Movement and camera on separate thumbs; joystick about 100 to 140 px diameter (tutorial-blog figure, treat as a starting point). |
| Large swing zone on the right half of the screen, with a visible aim cue | Swing is the main verb of the sport. Swipe direction sets shot direction; release fires | MEDIUM | Gesture-on-release with an aim guide, as in the sources. Do not use gestures for precise aim; keep the aim simple. |
| Dedicated shot modifier buttons (drop, clear, smash) in thumb reach | Mobile has no ZR/ZL. Switch Sports uses a modifier button for drop. Touch needs a visible equivalent | MEDIUM | Keep to three buttons maximum. Use context so a serve shows only serve options. |
| Landscape lock during a match, with a rotate prompt in portrait | Matches are wide; portrait leaves no room for the court | LOW | Use the Screen Orientation API where available; fall back to a prompt. |
| Browser gesture suppression: no scroll, pinch-zoom, or pull-to-refresh while playing | Without `preventDefault` on game touches, the browser steals input | LOW | Apply on the game canvas and its controls. |
| Two-finger or thumb-drag camera control on campus | Players expect to rotate the camera; the prototype already has drag-to-orbit | MEDIUM | Right-thumb drag on campus; disabled or auto-follow in match. |
| Keyboard and mouse parity: WASD or arrows to move, mouse drag or Space to swing, modifier keys for drop, clear, smash | Desktop players expect keyboard control and mouse swing; PROJECT.md requires both | MEDIUM | Define an input action layer (move, swing, shot modifier, interact) so keyboard, mouse and touch map to the same actions. |
| Control hints that match the input device in use | Mismatched hints ("press F" on a phone) break trust in the first minute | LOW | Detect touch vs keyboard on first input. |

### Table Stakes: Onboarding

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Guest entry with a nickname that can be skipped (random default) | Guest-first release; the first screen must not be a form | LOW | Nickname field optional; random Vietnamese-friendly default. |
| Playable within about 30 seconds of opening the page | Players decide quickly whether to stay. Several onboarding guides cite this window; treat as a target, not a measured fact | MEDIUM | Loading budget matters more than any tutorial. Show progress, load the campus first, stream extras. |
| Short first-match guide on the first visit (serve, one shot, score), with skip | Teach one idea at a time. Sports players hate a long tutorial but need the serve and drop explained | MEDIUM | Ten-second prompts in context, not a text wall. Repeatable from settings. |
| Practice space with a bot that does not score, reachable from the arena | Safe failure is the main way players learn timing. Sports games commonly offer practice modes | MEDIUM | Can be the same court as the first-match guide. |
| Vietnamese-first copy throughout, with consistent terms (cầu lông, giao cầu, cú smash) | Audience is Vietnamese-speaking; inconsistent terms feel machine-made | LOW | English can come later; do not block v1 on it. |
| Warning that guest data lives in this browser | Users lose avatars when they clear storage | LOW | Show once, lightly. An early, optional "keep your character" path becomes an account upgrade later. |

### Differentiators (Competitive Advantage)

Features that set the game apart. Not expected, but valued. Each is tied to the Core Value (the world must look beautiful and feel good).

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Đà Nẵng as the living backdrop: Cầu Rồng fire, Sun Wheel, Sông Hàn boats, moving traffic | Players come for the place. No competitor in this niche has a recognisable local setting. This is the signature feature | MEDIUM | Mostly already prototyped procedurally. Upgrade landmarks with CC0 models; keep the rest procedural to hold frame rate on phones. |
| Day, sunset and night presets that change sky, light and mood, with fireworks at night | The look of the world is the Core Value. Night fireworks give a reason to come back | HIGH | Prototype only changes fog and bloom. Prioritise lighting presets over new buildings. |
| Ambient life on campus: NPCs who play short rallies, reactive crowd or spectators near courts | Makes a quiet campus feel alive without multiplayer load. Cheap relative to the value | MEDIUM | Static NPCs are a known gap. Use scripted idle animations, not AI. |
| Court-side spectators and a live "watch a match" view from the campus | Shared-world feeling: others can see matches happening | HIGH | Strong differentiator. Defer to v1.x unless the server is already doing room state broadcast. |
| Shot-quality feedback that is readable from across the court (trail colour, arc, short call-out) | Feels good in a sports game; it is what players screenshot and share | LOW | Cheap, high value. |
| Adaptive or clearly labelled bot difficulty with three levels, one of which is genuinely hard | Casual games often have one easy bot and nothing else. A hard bot gives skilled players a reason to stay | HIGH | Bot tiers are the hardest part to balance; see bot section. |
| Cosmetic items inspired by Đà Nẵng and Vietnamese culture (for example nón lá, áo bà ba, a racket skin) unlocked through play | Identity and local pride; coins from matches. Cosmetic only, no purchases | MEDIUM | Needs a small item catalogue. Keep items to a handful for v1; each costs modelling time even with CC0 assets. |
| Haptic feedback on hit or smash where the device supports it | Makes touch play feel physical | LOW | Vibration API works on Android Chrome; iOS Safari does not support it (training knowledge, verify before relying on it). Treat as enhancement only. |
| Replay of the last smash or a great rally on the results screen | Shareable moments; used by Switch Sports-style games | HIGH | Only if state is recorded at a fixed rate. v1.x. |
| Quick-phrase emote set themed for the campus (Vietnamese phrases) | Light social channel with local flavour and no moderation cost | LOW | Fixed list. Can grow over time. |

### Anti-Features (Commonly Requested, Often Problematic)

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Free-text chat in the shared campus (v1) | Social games feel incomplete without it; Gather and WorkAdventure set the expectation | Moderation burden for a public, guest, unauthenticated audience; spam and abuse; language filtering for Vietnamese is nontrivial | Preset phrases and emote wheel. Revisit with accounts and reporting. |
| Ranked matchmaking and ELO in v1 | Competitive players ask for it; Rematch ranked is its core | Needs accounts or a persistent identity, a population large enough to match on skill, and a leaderboard. Guest players cannot carry a rating across devices | Quick match and room-based play. Add ranked after accounts exist. |
| Mid-match joining for online matches | Fills lobbies faster; feels like "no waiting" | The joiner starts behind; Awesomenauts players objected for exactly this reason | Join only before the match starts. Bots fill seats instead. |
| Silent bot substitution (bots that pretend to be humans) | Keeps matches full | Players resent it and feel cheated (Marvel Rivals, Badminton Clash complaints) | Label bots clearly; let a human reclaim a bot seat if they rejoin. |
| Realistic racket-shuttle physics with full Magnus spin and string-tension simulation | Badminton fans ask for realism; the handoff doc mentions Magnus spin | Hard to tune for fun, costly to synchronise across the network, and the audience wants timing feel rather than simulation fidelity. Mid-range phone budget is tight | Arcade shuttle with drag and gravity; two or three spin-like modifiers (drop, clear, smash) with clear visual feedback. |
| Stamina, injury, or fatigue systems | Adds depth in some sports games | Adds balancing problems and a second system to sync online. The sport is about timing and placement | Keep the match a clean timing game. |
| Pickleball and table tennis in v1 | Same engine, obvious expansion | Doubles the scope of rules, court, input and bot work before the first sport is proven. PROJECT.md defers them | Arenas stay in the campus as "coming soon". Build the sport-agnostic core so they can be added. |
| Real-money or paid cosmetics, battle passes, loot boxes | Common monetisation in casual games | Out of scope for v1; loot boxes raise age and fairness concerns for a public audience | Coins earned in play unlock cosmetics. Revisit monetisation in a later milestone with a proper decision. |
| Accounts and cross-device progress in v1 | Players expect saves that follow them | Requires a user store, auth, and privacy obligations before the core loop is proven | Guest play with localStorage and a server-issued guest token that can later be upgraded to an account. |
| Full 3D custom avatar modelling or a large cosmetic catalogue | Customisation depth is a selling point in similar games | Asset budget is free/CC0 only; each item costs modelling and testing time; large catalogues slow the customiser on phones | A small, polished set with colour variants. Add items over time. |
| Long cinematic intro or mandatory long tutorial | Sets a scene | Players bounce; the 30-second window matters | Start on the campus. Teach through a short first-match guide with skip. |
| Spectator mode for every match in v1 | Looks like a natural feature | Adds server load and a second view to test | Court-side viewing as a v1.x differentiator. |
| Player-run private rooms with passwords | Friends want privacy | Adds a secret-management flow; a room code gives most of the benefit | Room codes, private by default for invite-only rooms. |

---

## Badminton Specifics: Scoring, Serving, and Bots

### Scoring and rules (verified against BWF material)

| Rule | Current (Laws in force until 4 Jan 2027) | From 4 Jan 2027 (amended 25 Apr 2026) | Implementation note |
|------|------------------------------------------|----------------------------------------|---------------------|
| Scoring system | Rally point | Rally point | Point is scored on every rally. |
| Points per game | 21 | 15 | Changes from 21 to 15. |
| Win margin | Win by 2 | Win by 2 | Same. |
| Cap | At 29-all, the 30th point wins (cap 30) | At 14-all, the 21st point wins (cap 21) | This is the 3x15 change. |
| Games per match | Best of three (default) | Best of three (per the BWF Laws page) | Some formats are one game. |
| Change of ends and continuous play | Current clauses | Clauses 8 and 16 are amended | Read the official text before implementing these; not verified in full here. |
| Service height | Shuttle below 1.15 m at the moment of hitting | Same (Law 9.1.6) | Use as the serve legality check. |
| Singles service court | Right court on zero or even score, left on odd (Law 10.1) | Same expected; verify with the amended text | Server keeps serving after a win; receiver becomes server after a rally win. |
| Doubles service court | Serving side's score decides the court (Law 11.1) | Same expected | Receiver is diagonally opposite. Service order within a side is fixed. Either player of the winning side may serve first in the next game. |

**Implication:** The scoring rule set must be data, not code. Model it as `{ pointsToWin, cap, gamesToWin, changeEndsAt, serveRules }` with two presets: `classic21` (in force now) and `bwf3x15` (from 4 Jan 2027). Plan for the switch rather than hard-coding either. Expect the amended Clause 8 (change of ends) to change how ends are swapped mid-game, so keep that logic in the config layer too.

**Caveat on the 2027 change:** The 3x15 format was confirmed by the BWF AGM in April 2026 and the official Laws page lists an effective date of 4 January 2027, but the BWF page does not itemise every change, and the Council may adjust the date. Treat 3x15 as a planned preset to be confirmed closer to the release.

### Shots and inputs (desktop, touch, and the reference game)

| Shot | Trajectory intent | Switch Sports reference (from guides) | Desktop input (proposed) | Touch input (proposed) |
|------|-------------------|----------------------------------------|---------------------------|------------------------|
| Normal return | Flat, medium speed | Normal swing left or right | Mouse swing or Space | Swipe on swing zone |
| Clear | High, deep, slow descent | Not separately named in the source; treat as a default high swing | Shift + swing (or dedicated key) | Clear button held + swing |
| Drop | Short, steep, soft over net | Hold ZR or ZL while swinging gently | Ctrl + swing | Drop button + swing |
| Smash | Steep, fast downward | Swing downward from head height, or side swing (guides disagree) | Hold a key + fast swing | Smash button + fast swipe down |
| Serve | Legal serve below waist, diagonal | Swing upward from waist; drop serve with ZR or ZL | Serve key + swing up | Serve button + upward swipe |

The shot set is taken from Switch Sports guides (MEDIUM) and the common badminton shot list (training knowledge). The clear and smash input mappings are proposals to validate with playtests; the source reviews disagree on the smash motion.

### Bot difficulty

The tiers below are proposed design targets, not sourced figures. The percentages are placeholders to tune in playtests.

| Tier | Behaviour | Why it matters |
|------|-----------|----------------|
| Easy | Returns about 60 to 70 percent of shots, rarely smashes, places shots near centre, makes obvious mistakes | Gives new players a confident first win; prevents quitting on the first match |
| Medium | Returns most shots, uses clear and drop, occasionally smashes, reaches most shuttles | Matches the "normal" tier in similar games |
| Hard | Anticipates, places into corners, reads the player's position, smashes when the player is out of position | Gives skilled players a reason to stay. Must still lose sometimes |

Evidence: Switch Sports CPU tiers (Normal, Strong, Powerhouse) are described by reviewers as too easy at the "Strong" level for regular gamers and as the only tier that required effort at "Powerhouse" (MEDIUM, reviews). Badminton-specific behaviour per tier was not found. Tier design is a playtesting problem; set targets (for example, win rate for a regular gamer on each tier) rather than hard-coded behaviour.

Bot design advice (training knowledge, not verified): drive bots from the same input API as humans (`move`, `swing`, `shotType`) so that the bot cannot cheat physics. Add a reaction-time delay and aim error that scale with difficulty. Keep the bot's decision loop on the server for online matches so a bot seat in an online room behaves the same for both players.

---

## Feature Dependencies

```
Shared campus presence
    └──requires──> Server with presence and position relay
                       └──requires──> Guest identity (server-issued token)

Avatar customisation (saved)
    └──requires──> Shared avatar definition (used by campus, lobby, match)
    └──enhances──> Shared campus presence (remote avatars look right)

Badminton match core (court, shuttle, shots, scoring)
    └──requires──> Shared physics and rules module (used by client and server)
                       └──requires──> Scoring config (classic21 and bwf3x15 presets)

Bot opponent (singles)
    └──requires──> Match core
    └──requires──> Bot input API (same as human input)

Bot doubles partner and bot seat fill
    └──requires──> Bot opponent
    └──requires──> Doubles rules (serve order, court coverage)

Online match
    └──requires──> Match core
    └──requires──> Server-authoritative shuttle simulation
    └──requires──> Room system (create, join by code, list)
                       └──requires──> Guest identity

Quick match with bot fill
    └──requires──> Room system
    └──requires──> Bot seat fill
    └──requires──> Reconnect grace period (seat held, then bot)

Mobile controls
    └──requires──> Input action layer (move, swing, shot modifier, interact)
    └──enhances──> Every match feature (touch is a first-class input)

Onboarding first-match guide
    └──requires──> Match core and bot opponent
    └──requires──> Input hints by device

Snack-stall buffs
    └──conflicts──> Online match fairness (buffs must not change online matches in v1)
    └──enhances──> Campus only (buff lasts across lobby, never expires silently)

Accounts (later)
    └──enhances──> Cross-device avatar, progress, ranked (all deferred)
    └──requires──> Guest token design that can be upgraded (must be built now)

Ranked matchmaking
    └──requires──> Accounts and a population large enough to match on skill

Replay / spectate
    └──requires──> Fixed-rate match state recording (room-level)
```

### Dependency Notes

- **Presence depends on identity.** Even guest play needs a server-issued token so that the server can tell two browsers apart and can later upgrade a guest to an account without re-keying data.
- **Bots and online play share one input API.** If bots bypass the input layer, online bot seats will desync or cheat. Build the input layer before the bot.
- **Rules config before scoring UI.** Because the scoring rules change on 4 January 2027, the scoring and service code must read from config from day one.
- **Mobile input is an action layer, not a per-device branch.** Map keyboard, mouse and touch to the same actions so that the match code never asks what device is in use.
- **Buffs conflict with online fairness.** Snack buffs that change speed or jump would give one player an advantage in an online match. Keep buffs campus-only in v1, or disable them in matches.
- **Mid-match join conflicts with fairness.** Quick match fills seats before start. Join-in-progress is an anti-feature.

---

## MVP Definition

### Launch With (v1)

Minimum viable release: a complete, polished vertical slice of cầu lông in both modes, plus the shared world.

- [ ] Shared live campus with presence, name tags and preset emotes: this is the core promise.
- [ ] Đà Nẵng backdrop, with the lighting presets (day, sunset, night) that actually change the look: this is the Core Value.
- [ ] Smooth movement on keyboard and touch, with fixed collisions and world boundary.
- [ ] Avatar customiser with the finished set (hair, face with blink, shirt colour, live preview).
- [ ] Badminton court, shuttle flight, swing-to-hit with timing feedback, and the core shots (serve, normal, clear, drop, smash).
- [ ] Rules-correct scoring and serving through a config with the `classic21` preset; `bwf3x15` as a planned preset.
- [ ] Singles and doubles against bots, with three bot difficulty tiers and a bot partner.
- [ ] Online singles and doubles through a room list, room codes, quick match with bot fill, and a reconnect grace period.
- [ ] Touch joystick, swing zone, shot buttons, landscape lock, browser gesture suppression, and keyboard/mouse parity.
- [ ] Guest nickname, localStorage avatar save, and a first-match guide with skip.
- [ ] Quick and standard match length presets. Rematch on the results screen.
- [ ] Graphics quality setting with a phone default.

### Add After Validation (v1.x)

- [ ] Net shot and a broader set of shot variations: add once the four core shots are tuned.
- [ ] Court-side spectators and "watch a match" from the campus: once room state broadcast is stable.
- [ ] Replays of the last smash or great rally: after recording is in place.
- [ ] Ambient NPC rallies and crowd life: cheap, high-value; add once core is stable.
- [ ] More cosmetics (Đà Nẵng-themed items) with coins from play.
- [ ] Haptics on supporting devices.
- [ ] Password-free private rooms with an invite link that expires.
- [ ] English UI as a secondary language.

### Future Consideration (v2+)

- [ ] Accounts, cross-device progress, match history, and leaderboards: depend on the guest-to-account upgrade path.
- [ ] Ranked matchmaking: needs accounts and population.
- [ ] Pickleball and bóng bàn: same engine, new rules, court and bot logic. Deferred per PROJECT.md.
- [ ] Free-text chat with moderation: revisit only with accounts and reporting tools.
- [ ] Monetisation: a separate decision, not part of this research.

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Shared live campus presence | HIGH | HIGH | P1 |
| Đà Nẵng backdrop and lighting presets | HIGH | MEDIUM | P1 |
| Shuttle flight with timing-based swing | HIGH | MEDIUM | P1 |
| Rules-correct scoring and serving (config) | HIGH | MEDIUM | P1 |
| Bot singles with three tiers | HIGH | HIGH | P1 |
| Bot doubles partner and seat fill | HIGH | HIGH | P1 |
| Room list, code join, quick match with bot fill | HIGH | HIGH | P1 |
| Touch joystick and swing zone | HIGH | MEDIUM | P1 |
| Keyboard and mouse parity via action layer | HIGH | MEDIUM | P1 |
| Avatar customiser completion | MEDIUM | MEDIUM | P1 |
| Guest nickname and localStorage save | HIGH | LOW | P1 |
| First-match guide with skip | HIGH | MEDIUM | P1 |
| Reconnect grace period and bot takeover | MEDIUM | MEDIUM | P1 |
| Rematch on results screen | MEDIUM | LOW | P1 |
| Quality setting with phone default | HIGH | MEDIUM | P1 |
| Preset emotes and chat bubbles | MEDIUM | LOW | P1 |
| Net shot | LOW | MEDIUM | P2 |
| Court-side spectators | MEDIUM | HIGH | P2 |
| Replays | MEDIUM | HIGH | P2 |
| Ambient NPC rallies | MEDIUM | MEDIUM | P2 |
| Cosmetic catalogue beyond first set | MEDIUM | MEDIUM | P2 |
| Haptics | LOW | LOW | P3 |
| Accounts and cross-device progress | HIGH | HIGH | P3 |
| Ranked matchmaking | MEDIUM | HIGH | P3 |
| Free-text chat | MEDIUM | HIGH | P3 |

**Priority key:**
- P1: Must have for the first release
- P2: Should have, add after the first release proves itself
- P3: Future consideration

---

## Competitor Feature Analysis

| Feature | Nintendo Switch Sports (badminton) | Badminton Clash 3D (Miniclip, mobile) | Rematch (football, 2025) | Gather / WorkAdventure (social web lobby) | Battlefield 6 (bot fill, not a sports title) | Our Approach |
|---------|------------------------------------|----------------------------------------|---------------------------|-------------------------------------------|----------------------------------------------|--------------|
| Core input | Motion swing; ZR/ZL for drop and serve variants | Touch swipe, 1v1 online | Team play with ability inputs | Keyboard/touch movement; proximity interaction | Gamepad, keyboard | Joystick plus swing zone with modifier buttons; keyboard/mouse parity |
| Shot set | Normal, drop, smash, serve variants | Reported as 1v1 online with real-time physics | N/A | N/A | N/A | Serve, normal, clear, drop, smash in v1; net shot in v1.x |
| Scoring | Not confirmed for badminton in sources | Not confirmed | N/A | N/A | N/A | Config-driven rally point, with classic21 and bwf3x15 presets |
| CPU / bot tiers | Normal, Strong, Powerhouse; Strong called easy by reviewers | Reviewer complaints about bot encounters in online play | Bots missing at launch; training planned | N/A | Bot quota fills matches; bots leave when humans join | Three tiers, labelled bots, bot partner, same input API |
| Matchmaking | N/A (local) | Online 1v1; opaque matchmaking noted | Quick Match and Ranked, both human vs human | Rooms and spaces | Bots fill queue, then leave | Room list, room code, quick match with bot fill before start; no mid-match join |
| Social in the world | Mii-based, no shared world | Little | N/A | Presence, emoji status, emotes, proximity audio | N/A | Shared campus, preset emotes, name tags; no free-text chat in v1 |
| Post-match loop | Results and rematch | Short matches of about 1 to 2 minutes (per listing) | Back to main menu after each match (criticised) | N/A | N/A | Rematch from the results screen; back to campus as a second option |
| Identity | Nintendo account | Account-based | Account-based | Guest or account | Account-based | Guest nickname now; account upgrade path later |

---

## Open Questions and Gaps

- **Switch Sports badminton scoring and bot tiers:** Not found in sources. Badminton-specific CPU behaviour is not documented. Treat as unknown; set tier targets by playtest.
- **Reconnect behaviour in browser sports games:** No authoritative source found. The grace period and bot-takeover numbers are assumptions to tune.
- **Mobile swing controls:** Sources are generic. The swipe-on-release and aim-cue pattern is supported only by one blog-style source. Validate on real phones before committing to it.
- **Joystick sizing and haptic support:** The 100 to 140 px figure and iOS vibration limits come from tutorial blogs or training knowledge. Verify on target devices.
- **3x15 details:** The official BWF Laws page is the authority for the amended Clauses 7, 8 and 16. This research confirmed the change exists and its date; the full text was not read.
- **Onboarding timing:** The 30-second target is industry advice, not measured. Measure load-to-first-move on a mid-range phone during the prototype phase.
- **Doubles court coverage bot:** Requires its own design pass; no source covered it.

---

## Sources

**Official and authoritative (primary):**
- [BWF Laws of Badminton, official page (amended 25 April 2026; effective 4 January 2027)](https://worldbadminton.com/laws/index.html). Read via WebFetch summary; service height, rally scoring, cap and doubles service rules confirmed in the summary. Confidence: MEDIUM for the summary, HIGH for the rule content it restates from the 2025 Laws.
- [BWF news: Key Changes Under the 3x15 Scoring System (26 April 2026)](https://bwfbadminton.com/news-single/2026/04/26/key-changes-under-the-3x15-scoring-system). Appeared in search results; not opened directly. Confidence: MEDIUM.
- [BWF Laws history page](https://worldbadminton.com/laws/history.htm). Cited for the 3x15 (max 21) label. Confidence: MEDIUM.

**Game references (secondary, reviews and guides):**
- [Nintendo Switch Sports badminton guide, Samurai Gamers](https://samurai-gamers.com/nintendo-switch-sports/badminton-guide/). Shot inputs and serve motions. Confidence: MEDIUM.
- [Nintendo Switch Sports tips, GGRecon badminton tips](https://www.ggrecon.com/guides/nintendo-switch-sports-badminton-tips/). Drop and smash inputs. Confidence: MEDIUM.
- [Nintendo Switch Sports CPU Difficulty Rank Guide, Samurai Gamers](https://samurai-gamers.com/nintendo-switch-sports/cpu-difficulty-rank-guide/). Tier names; Powerhouse section incomplete. Confidence: LOW.
- [Nintendo Switch Sports review, GFinity](https://www.gfinityesports.com/nintendo-switch-sports/review-offline/). Strong tier "easy", offline thin. Confidence: LOW to MEDIUM.
- [Badminton Clash 3D, Miniclip listing](https://mwm.ai/apps/badminton-clash/6777027695). Online 1v1 description. Confidence: LOW (store listing).
- [Badminton Clash 3D, app-store listing](https://apps.apple.com/us/app/id6444045683?l=en-us). Store description. Confidence: LOW.
- [Rematch quick match and ranked reviews, Press Start](https://press-start.com.au/reviews/ps5-reviews/2025/06/22/rematch-review-not-exactly-a-shutout/). Mode split, bots missing at launch, post-match menu criticism. Confidence: MEDIUM.
- [Rematch review, The Sixth Axis](https://www.thesixthaxis.com/2025/06/19/rematch-review/). Matchmaking quality split. Confidence: MEDIUM.
- [Rematch review, Xbox Tavern](https://www.xboxtavern.com/rematch-review/). Quick match experience. Confidence: MEDIUM.

**Design precedents (forums, news, patents; treat as anecdote):**
- [Battlefield 6 bots, Games HQ](https://gaminghq.eu/2025/11/06/why-battlefield-6-uses-bots). Bots fill queue and leave when humans join. Confidence: LOW.
- [Battlefield 6 matchmaking bug reports, EA forums](https://forums.ea.com/idea/battlefield-6-bug-reports-en/matchmaking-not-filling-small-modes-with-ai-to-start-the-round-bot-quota-issue/12808994). Failure modes of bot fill. Confidence: LOW.
- [Awesomenauts bot-start discussion, Game Developer](https://gamedeveloper.com/design/entertaining-players-while-waiting-for-matchmaking). Mid-match join complaints. Confidence: LOW to MEDIUM.
- [Marvel Rivals bot accusations, Win.gg](https://win.gg/marvel-rivals-eeom-bots-matchmaking/). Silent bot fill complaints. Confidence: LOW.

**Social lobby references:**
- [Gather Town features and guest guide](https://s3.wp.wsu.edu/uploads/sites/167/2021/09/guest-guide-to-gather.pdf). Presence status, emotes, guest shortcuts. Confidence: MEDIUM.
- [WorkAdventure FAQ](https://workadventu.re/faq). Proximity chat model. Confidence: MEDIUM.
- [Gather 1.0 features](https://support.gather.town/articles/3950877146). Feature overview. Confidence: MEDIUM.

**Mobile controls and onboarding (generic guidance; low confidence on specifics):**
- [MDN: Mobile touch controls](https://developer.mozilla.org/en-US/docs/Games/Techniques/Control_mechanisms/Mobile_touch). Introduction only. Confidence: MEDIUM.
- [Coherent Labs: virtual joystick UI tutorial](https://coherent-labs.com/blog/uitutorials/virtual-joystick). Joystick implementation pattern. Confidence: LOW.
- [Touch controls for mobile games: input patterns and feedback](https://cursa.app/en/page/touch-controls-for-mobile-games-input-patterns-and-feedback). Swipe-on-release, aim cue. Confidence: LOW.
- [Abratabia: touch controls and virtual joystick](https://abratabia.com/game-controls/touch-controls.php). Sizing, gesture limits, browser default behaviour. Confidence: LOW.
- [Kindatechnical: touch input and mobile controls](https://kindatechnical.com/game-development/touch-input-and-mobile-controls.html). Thumb-zone layout. Confidence: LOW.
- [Game onboarding practice: FTUE toolkit](https://liquidandgrit.com/first-time-user-experience-ftue-toolkit). Teach one idea at a time, practice modes. Confidence: LOW (agency blog).

**Netcode and guest identity:**
- [Edgegap: input delay vs rollback](https://edgegap.com/blog/how-to-mitigate-latency-in-multiplayer-games-input-delay-vs-rollback). Rollback suits low ping (vendor claim, about 50 ms). Confidence: LOW (vendor).
- [Lag compensation: prediction, interpolation, rollback](https://kindatechnical.com/game-development/lag-compensation-prediction-interpolation-and-rollback.html). Overview. Confidence: LOW.
- [Browser game backend: guest logins and saves](https://crux.supercraft.host/blog/webgl-browser-game-backend/). Guest tokens and cache-clear risk. Confidence: LOW.
- [Pixel Fleet guest accounts, open-source example](https://plazmaburst.miraheze.org/wiki/Guest). Hashed server-side tokens; no lookup by display name. Confidence: LOW.

---
*Feature research for: public browser 3D racket-sports game with shared social lobby (cầu lông first)*
*Researched: 2026-11-15*
