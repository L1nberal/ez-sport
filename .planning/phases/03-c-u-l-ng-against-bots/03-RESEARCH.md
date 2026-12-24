# Phase 3: Cầu Lông Against Bots - Research

**Researched:** 2026-12-24
**Sources:** BWF Laws of Badminton, Section 4.1, version 2.1 of 29 May 2023 (PDF read, court diagram viewed); worldbadminton.com copy of the Laws effective 4 January 2027 (read; not a BWF site); handoff document; prototype source; Phase 1 and 2 code; own flight calculations
**Confidence:** HIGH for court and laws up to 2023, and for code facts; MEDIUM for the 3x15 text (BWF pages refused access); LOW for how good bot levels and controls feel until people play them

## Decisions

Planning assumptions. The owner can change any of them.

| ID | Decision | Why |
|----|----------|-----|
| C-01 | The match is played in a hall of its own, not inside the campus building | The building is 20 x 12.5 m; the court alone is 13.4 m long |
| C-02 | The hall has a wooden floor, a green court mat and a glass wall with Sông Hàn and Cầu Rồng in the current mood | Core value: the Đà Nẵng world stays in view |
| C-03 | Three shots, one button each: phông cầu (J, left mouse), bỏ nhỏ (K, right mouse), đập cầu (L, Shift + left mouse). Space jumps; phông cầu pressed in the air is a jump smash too | The handoff's keys, plus a standing smash (MAT-03) |
| C-04 | The held direction at the moment of the hit aims the shot. Nobody aims with a cursor | Same on keyboard and joystick |
| C-05 | Swinging early is forgiven: the swing waits up to 0.35 s for the shuttle to come within reach. Timing changes accuracy, never whether the racket passes through | Phones have delay; newcomers need it |
| C-06 | The serve is press, hold and let go: the longer, the deeper. Too short or too long is a service fault | MAT-04 needs faults that a player can cause |
| C-07 | Laws the game keeps by itself: service height, feet, right court, base hit first, touching or crossing the net with the body | The player cannot break them, so they need no call |
| C-08 | Games to 15, two clear, cap 21, best of three; ends change after each game and at 8 in the third. No 60 s and 120 s breaks: a card of 3 s instead | MAT-05; nobody waits two minutes in a browser |
| C-09 | The player always looks from their own end: the camera moves round when ends change | Controls keep their direction |
| C-10 | A match pauses by itself when the tab is hidden, the phone is upright or graphics are lost | Phase 1 rules, applied to a match |
| C-11 | Coins: win 60 / 90 / 140 and loss 30 / 40 / 50 for Dễ / Vừa / Khó; forfeit and practice 0 | Prices from the prototype: cá viên chiên 150, trà tắc 120 |
| C-12 | Snacks last 120 s of time in the campus: speed x1.35, jump speed x1.25. Eating again sets the time back to 120 s, and effects of the two stalls add up | Prototype values; there they never ended |
| C-13 | No sound in this phase | No requirement asks for it. Owner may add it: hits and calls can be made in code without downloads |
| C-14 | No downloads and no new packages: racket, shuttle, net and hall are made in code | Small, in our own style |

## Court (metres)

Read from Diagram A of the BWF Laws. x across, z along, net at z = 0. Lines are 0.04 wide and belong to the area they mark (Law 1.3), so every value is an outer edge.

| Item | Value |
|------|-------|
| Length, width doubles, width singles | 13.40, 6.10, 5.18 |
| Back line | 6.70 from the net |
| Short service line, near edge | 1.98 from the net |
| Long service line for doubles, outer edge | 5.94 from the net (0.76 from the back: line 0.04 + gap 0.72). Some sites print 0.72 or 0.76: both describe this line |
| Centre line | 0.04 wide, belongs to both service courts |
| Net top | 1.55 at the posts, 1.524 at the centre; 0.76 deep |
| Posts | on the doubles side lines, in singles too |

## Rules to Implement

| Rule | Law |
|------|-----|
| Point on every rally; the winner of the rally serves next | 7.3, 10.3, 11.3 |
| 15 points; from 14-all two clear; at 20-all the 21st point wins | 7.2, 7.4, 7.5 (2027 text) |
| Winner of a game serves first in the next | 7.6 |
| Serve from the right court on an even score of the serving side, from the left on an odd one, diagonally | 10.1, 11.1 |
| Doubles: players change service courts only when they win a point on their own serve; order: first server, partner of first receiver, partner of first server, first receiver | 11.1.5, 11.3, 11.4 |
| Doubles serve is long beyond 5.94, singles beyond 6.70; the side lines follow the mode | Diagram A |
| Faults: outside, not over the net, two hits by one side, shuttle on a player, receiver's partner takes the serve | 13.2, 13.3 |
| A serve that touches the net and lands in the right court is good | 13.2 names only a shuttle caught in or on the net |
| Rules are data (`RuleSet`), so games to 21 can be added later (MAT-22) | |

## Shuttle

Gravity plus drag that grows with the square of speed: `a = -g - (g / vt²) |v| v`, with terminal speed `vt` = 6.8 m/s as the start value. That number is a common textbook value that the search did not confirm; it is a tuning constant.

Calculated on 2026-12-24 with 240 steps a second, best speed at most 75 m/s, from 20 contact points between 0.6 and 6.6 m behind the net:

| Shot | Lands | Speed at the racket | Time in the air |
|------|-------|---------------------|-----------------|
| Phông cầu | 5.9 m deep | 14 to 56 m/s | 1.4 to 2.7 s |
| Bỏ nhỏ | 1.5 m deep | 4 to 22 m/s | 0.7 to 1.3 s |
| Đập cầu, contact above 2.2 m | 4.6 m deep | 35 to 73 m/s | 0.2 to 0.8 s |
| Short serve, long serve | 2.35 m, 6.1 m | 9 to 11, 34 to 36 m/s | 1.0, 2.1 to 2.3 s |

- Every shot is possible from every point, except a clear from right at the net below about 1 m, which needs a steeper angle than the 75 degrees tried.
- At 73 m/s the shuttle covers 1.2 m in one tick of 1/60 s. Use 4 substeps and swept tests for net, racket and floor (Pitfall 1).
- A smash from the back leaves about 0.8 s. A player at 5.2 m/s with 1.35 m reach covers it from the middle, not from a corner.

## Match Movement

Campus speed is 9.2 m/s, too fast for half a court of 6.7 m, and a campus jump rises 2 m. In a match everybody, bots included, has run speed 5.2 m/s and jump speed 5.4 m/s (0.6 m). `stepPlayer` gets these as a parameter. Snacks use the same parameter, in the campus only.

## Code Facts That Shape the Plans

- `game.ts` (490 lines) owns campus, input, UI and frame loop. A second place to play needs it split first.
- `createView` draws one scene. It must be able to change scene and camera without a new renderer; a second one would double graphics memory.
- The simulation may use only `+ - * /` and `Math.sqrt` where results must repeat between browsers. Aiming may use other functions, since the server will decide in Phase 5.
- Random numbers in the simulation come from a seed kept in its state, never from `Math.random`.
- `Save` is repaired field by field, so new optional fields need no new version.
- `isTyping`, `Reason` blocks and `createDialog` exist and are to be reused. `interaction.spec.ts` checks that all visible text is in `vi.ts`.
- Lights must not be added or removed while playing. The hall has its own scene and lights, prepared while the lobby panel is open.
- The skeleton has shoulder and elbow bones but no hand bone. The racket hangs on `elbowR`.

## Budgets

| Preset | Draw calls | Triangles | Frame rate |
|--------|-----------|-----------|------------|
| Hall, high | 200 | 800k | 60 fps on the development Mac |
| Hall, phone, full detail | 110 | 350k | 30 fps or better on a mid-range phone |
| Hall, phone, lowest detail | 80 | 200k | same phone when hot |

Entering a match takes at most 2 s on the Mac, with no frame over 100 ms. First visit stays within 1.5 MB. No real phone has been measured yet (Phase 1 and 2 checks are postponed).

## Review Focus

Situations the requirements do not mention but players will meet. Each has a test in the plan named.

- The player never presses anything: serve and match still make sense, and nothing hangs (03-02, 03-05)
- Switching tabs or turning the phone in the middle of a smash: the rally waits, and continues after a countdown (03-05)
- Graphics lost during a match: score and rally are still there (03-05)
- Two shot buttons at once, or a button held down for the whole rally: one swing, no automatic play (03-02, 03-03)
- A match finished while the game is open in a second tab: coins are added once and not lost (03-05)

## Pitfalls That Apply

From `.planning/research/PITFALLS.md`: 1 (tunnelling), 2 (drag), 3 (frame rate), 4 (server authority later), 12 (shader hitches), 16 (bots), 17 (doubles bots), 19 (rules), 22 (changing places).

## Package Legitimacy Audit

No packages are added.
