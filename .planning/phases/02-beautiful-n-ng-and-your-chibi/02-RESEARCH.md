# Phase 2: Beautiful Đà Nẵng and Your Chibi - Research

**Researched:** 2026-12-24
**Sources:** prototype source, Phase 1 code, `.planning/research/*`, installed three 0.187.0, npm registry, web search summaries
**Confidence:** HIGH for code facts; MEDIUM for model packs and landmark facts (search summaries, pages not opened); phone speed is UNKNOWN until 01-05's phone check

## Decisions

Owner direction (2026-12-24): the style, art and graphics must be fancy and smooth.
Everything else is a planning assumption the owner can change.

| ID | Decision | Why |
|----|----------|-----|
| B-01 | Keep our own chibi and rebuild it as one skinned model with bones, authored in code | Free rigged packs do not fit: KayKit characters are fantasy adventurers, Quaternius bases have teen or adult proportions at about 13k triangles. Ours already has the look the owner likes |
| B-02 | Cars, boats and street props come from Kenney CC0 packs; motorbikes, conical hats, lanterns and both landmarks are our own | Generic things are free and good; Đà Nẵng things do not exist as CC0 |
| B-03 | Every download is shown to the owner first (file, source, size) | Standing safety rule. Without a yes, 02-04 builds the same props in code |
| B-04 | Three moods: "Ngày nắng", "Hoàng hôn", "Đêm sông Hàn". New visitors start in the day; the choice is saved | WLD-04 |
| B-05 | No fireworks in this phase | WLD-20 is v2 in REQUIREMENTS.md, though PROJECT.md lists them. Owner may pull them in |
| B-06 | The river stays scenery; the playable area does not change | WLD-02 asks for a backdrop |
| B-07 | Mirror water on the high preset only; phones get sky-coloured water with sun glitter and light streaks | A mirror draws the scene a second time |
| B-08 | A visitor lands in the campus at once with a random look and name; a small card offers to change them | GST-01: no form before play |
| B-09 | Coins start at 0 and are shown; earning is Phase 3 | GST-02 needs them saved, MAT-10 earns them |
| B-10 | Nicknames: 2 to 16 visible characters. Word filtering is ONL-09 in a later phase | Nobody else sees names yet |

## Look and Motion Targets

- Mood changes cross-fade over 1.5 s; no pop, no frame over 50 ms after the first change.
- Night is bright enough to read faces and paths; light comes from windows, lamps, lanterns, the dragon and the wheel.
- Landmarks are recognisable as silhouettes alone, from spawn and from the north gate.
- Water moves, reflects the mood and catches the sun; it is never one flat colour.
- Everything keeps the Phase 1 shape language: soft edges, warm saturated colours, colours baked darker towards the foot.
- UI keeps the Phase 1 easing, durations and glass style.

## Budgets

Measured on 2026-12-24, phone preset at 844x390: 122 draw calls, 712k triangles.

| Preset | Draw calls | Triangles | Frame rate |
|--------|-----------|-----------|------------|
| High, mirror included | 350 | 1.6 million | 60 fps on the development Mac |
| Phone, full detail | 200 | 900k | 30 fps or better on a mid-range phone |
| Phone, lowest detail | 130 | 400k | same phone when hot or slow |

First visit: at most 1.5 MB transferred before the player can walk. Models may load afterwards.
Budgets may be tightened by the phone check. They may not be loosened without the owner.

## Backdrop Facts to Port (metres; +z south)

| Item | Prototype | Phase 2 |
|------|-----------|---------|
| South road | z 44.5, 10.5 deep, x ±130 | same, with kerbs, crossings and lane marks |
| North road (Bạch Đằng) | z -44.5, 10.5 deep | same |
| Promenade and railing | z -51.8, railing z -53.8 | z -49.75 to -54.25 so it no longer overlaps the road; lamps and palms |
| Cars | 6, at 8 to 13 m/s, both directions | 10 cars and 8 motorbikes |
| Sông Hàn | z -54 to -116, 360 wide, y 0.05 | z -54.25 to -116, wider than the view, surface below the promenade |
| Boats | z -68 at 3.4 m/s, z -94 at -2.8 m/s | same lanes |
| Cầu Rồng | centre (0, -85), along x, deck y 6.2, 170 long, 12.5 wide; head at x 72 | same place, still seen from the side along the river (the real one crosses it); five main arches, scales, head, tail; approach spans reach the banks |
| Towers | Hành chính (-75,-128) h52; Novotel (-42,-126) h46; Vinpearl (45,-126) h48; Danang Plaza (-72,10) h36; Han Tower (72,12) h38 | same places, own silhouettes, lit windows |
| Sun Wheel | centre (82, 28, -125), radius 18, 12 spokes | same; double rim, thin spokes, 32 cabins that stay upright |

Real references: the bridge is about 666 m long and 37.5 m wide with five main spans and three approach
spans, and breathes fire on weekend evenings at 21:00. The wheel is 115 m high with 64 cabins.
The names of real buildings are used only as signs, as in the prototype.

## Code Facts That Shape the Plans

- `world/sky.ts` fixes the sun direction, fog (48 to 210 m), light and sky colours as constants. The far shore is 141 m from spawn, so fog must open up or the city stays invisible.
- `world/ground.ts` draws one 460 m plane, with hills. It must leave out the river.
- Shared materials come from `finishMaterial()`. A new finish `'lamp'` whose brightness follows the mood lights every window at once with no new material per building.
- Lights must not be added or removed while playing: three recompiles every shader. Change intensity only.
- three's `Reflector` and `Water` do not expose their camera in 0.187.0, so scenery cannot be left out of the mirror. Write a small mirror pass.
- Anything drawn into graphics memory once (reflection maps) must be rebuilt in `Daylight.reflect()` after graphics loss.
- `isTyping()` already ignores text fields and `isComposing`. Keys held when a field takes focus are not yet released.
- `createViewport()` follows `visualViewport`, so the phone keyboard would shrink the game to a strip. Ignore size changes while a text field has focus.
- `ChibiLook` and `drawFace()` are used by the HUD portrait too; one definition must feed all of them (AVT-06 later).

## Typing Vietnamese

Two different mechanisms must both work: composition events (macOS and phone keyboards), and tools such as
UniKey and EVKey that send Backspace and replacement characters. Use a plain `<input>`, never rewrite its value
while `isComposing`, validate on commit, and normalise to NFC. macOS built-in Telex may send either.

## Saved Data

- Safari can delete localStorage and IndexedDB after seven days of Safari use without a visit. Say so gently, and offer the code.
- Write to both localStorage and IndexedDB; read both and take the newest valid one.
- Storage may throw or be missing in private windows: play on, and say that nothing is saved.
- Two tabs: listen to `storage` events, the newest save wins.
- The save can be edited by its owner. Coins are cosmetic and are never trusted by the server.

## Package Legitimacy Audit

Checked on the npm registry on 2026-12-24.

| Package | Version | Use | Licence | Verdict |
|---------|---------|-----|---------|---------|
| @gltf-transform/cli | 4.5.1 | Build-time model optimiser, dev dependency | MIT | [OK], already chosen in STACK.md; no postinstall script |

GLTFLoader and the meshopt decoder ship with three. No runtime package is added.

## Model Sources

| Pack | Licence stated by | Size | Use |
|------|-------------------|------|-----|
| Kenney Car Kit 3.0 | kenney.nl, CC0 | 3.4 MB zip | cars |
| Kenney Watercraft Kit | kenney.nl, CC0 | confirm before asking | boats |
| Kenney City Kit (Roads) | kenney.nl, CC0 | confirm before asking | lamps, signs, barriers if present |

Search summaries only; the pages and zip contents have not been opened. Read the licence file inside each zip.

## Review Focus

Situations the requirements do not mention but players will meet. Each has a test in the plan named.

- Turning the phone upright while typing a nickname: nothing typed is lost (02-06)
- Losing the graphics while the studio is open: the studio and choices stay (02-06)
- Importing a code while the game is open in a second tab: both show the same character (02-06)
- Models that fail to load or arrive damaged: simple versions drive instead (02-04)
- A screen or power-saving mode fixed at 30 Hz: detail is not lowered for nothing (02-07)

## Pitfalls That Apply

From `.planning/research/PITFALLS.md`: 7 (draw calls), 8 (GPU memory), 9 (context loss), 10 (pixel ratio and bloom),
11 (shadows), 14 (typing), 27 (iPhone Safari), 30 (fonts before text), and the guest-storage and licence pitfalls.
