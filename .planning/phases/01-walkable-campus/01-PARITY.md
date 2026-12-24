# Prototype Parity List

What the rebuild does with each thing in `original-code/racket_campus_3d_ui_design_system.html`.
Port behaviour, not code. Pictures are in `reference/`; exact sizes and positions are in `01-RESEARCH.md`.

**Verdicts:** Keep = same behaviour, better looking. Fix = the prototype is wrong or unfinished. Drop = not carried over.
"Seen" marks defects found in the reference pictures.

## World

| Item | Prototype behaviour | Verdict | Phase |
|------|---------------------|---------|-------|
| Plaza | Tiled disc, radius 17, raised 0.26 m; feet sink into it | Fix | 1 |
| Paths | N-S and E-W paths raised 0.22 m; feet sink into them | Fix | 1 |
| Fountain | Basin with turning gold trophy | Keep | 1 |
| Fountain water | Still disc, no animation | Fix | 1 |
| Fence and two gates | Stone base, iron bars, gold caps, signed archways | Keep | 1 |
| Cầu lông arena | Green hall with barrel roof | Keep | 1 |
| Pickleball arena | Court under a canopy that has no posts; fully blocked by a circle | Fix | 1 |
| Bóng bàn arena | Octagonal pagoda | Keep | 1 |
| Arena signs | Text cut off at both ends on the pickleball, bóng bàn and both gate signs (seen) | Fix | 1 |
| Bóng bàn sign | Middle of the sign is hidden inside the wall (seen) | Fix | 1 |
| Sign wording | "PHASE 3/4/5" and English subtitles | Drop | 1 |
| Snack stalls | Cá viên chiên and trà tắc carts with sellers; awnings float without posts (seen) | Fix | 1 |
| Trees | 16 trees, no colliders | Fix | 1 |
| Lobby NPCs | Three standing characters, no colliders | Fix | 1 |
| Walking NPCs | None | Drop | v2 (WLD-21) |
| Petals and fireflies | Empty function | Drop | v2 (WLD-21) |
| Trigger rings | Flat glowing rings, partly hidden under the plaza | Fix | 1 |
| World boundary | None outside the gates | Fix | 1 |
| Horizon | Ground edge and empty distance visible | Fix | 1 |
| Roads and moving cars | Two roads, six cars, no colliders | Keep | 2 |
| Sông Hàn and boats | Flat blue plane, two cruise boats | Fix | 2 |
| Cầu Rồng | Row of gold balls, blocky head, fire on a timer | Fix | 2 |
| Five named towers | Boxes with window textures and name signs | Keep | 2 |
| Sun Wheel | Flat ring with spokes, no cabins | Fix | 2 |

## Look

| Item | Prototype behaviour | Verdict | Phase |
|------|---------------------|---------|-------|
| Overall colour | Greyish and washed out (seen) | Fix | 1 |
| Shadows | Default shadow area; no visible shadows in any picture (seen) | Fix | 1 |
| Bloom | Full resolution on every device | Fix | 1 |
| Time presets | Only fog, light strength and bloom change; day, sunset and night look nearly the same (seen) | Fix | 2 |
| Night fireworks | Named in the preset, never built | Drop | v2 (WLD-20) |

## Movement and Camera

| Item | Prototype behaviour | Verdict | Phase |
|------|---------------------|---------|-------|
| Time step | Fixed dt of 0.016 per frame; twice as fast at 120 Hz | Fix | 1 |
| Run and jump | 9.2 m/s, jump 9.8, gravity 24, instant start and stop | Fix | 1 |
| Facing | Snaps to the new direction | Fix | 1 |
| Limb swing | Runs on the clock and snaps to rest | Fix | 1 |
| Building colliders | Circles on rectangular buildings | Fix | 1 |
| Click-to-run steering | Adds the camera angle to a world direction, so it steers wrong | Fix | 1 |
| Click-to-run control | Overrides WASD until arrival; can stick on the fountain forever | Fix | 1 |
| Follow camera | Eases per frame, so it depends on frame rate; passes through buildings | Fix | 1 |
| Mouse drag camera | Works | Keep | 1 |
| Touch input | None | Fix | 1 |
| Context loss and backgrounding | Not handled | Fix | 1 |

## Interface

| Item | Prototype behaviour | Verdict | Phase |
|------|---------------------|---------|-------|
| Glass panel style | Dark translucent rounded panels | Keep | 1 |
| "UI Inspector" top bar | Design tool navigation; covers the phone screen (seen) | Drop | 1 |
| Minimap | Empty box with three buttons and a dot; only the buttons respond | Fix | 1 |
| Phone layout | Desktop panels cover much of an 844x390 screen (seen) | Fix | 1 |
| World labels | Click to run; can sit under the top bar (seen) | Fix | 1 |
| Zone prompt and F key | Works | Keep | 1 |
| Key hints | Always shown, also on touch screens | Fix | 1 |
| Toast | Timer is not restarted by a new message | Fix | 1 |
| FPS counter | Static text "60" | Fix | 1 (debug overlay only) |
| Text fields | Game keys ignored only for INPUT; no Vietnamese typing check | Fix | 1 (keys), 2 (Telex and VNI) |
| Online player count | Hard-coded | Drop | 1 (real count in Phase 4) |
| Arena panel | Hard-coded rooms, buttons only show a toast | Drop | 1 (bot play in Phase 3, rooms in Phase 5) |
| Scripts and fonts | Loaded from CDNs; `three.min.js` loaded twice; `w-88` is not a class | Fix | 1 |

## Avatar and Economy

| Item | Prototype behaviour | Verdict | Phase |
|------|---------------------|---------|-------|
| Chibi | Built from primitives, no racket in the campus | Keep | 1 |
| Avatar face | Eyes are wrongly mapped and show as rings over the hair; only the mouth is readable (seen) | Fix | 1 |
| Modelled chibi | None | Fix | 2 |
| Hair styles | Buttons only show a toast | Fix | 2 |
| Face expressions | "Determined" looks the same as "happy" | Fix | 2 |
| Blinking | Drawn but never triggered | Fix | 2 |
| Shirt colour | Works | Keep | 2 |
| Name | Changes the HUD only; no name tags | Fix | 2 |
| Default name | "Nhật Linh Pro" | Drop | 1 ("Khách") |
| Saving | None | Fix | 2 |
| Coins | Start at 2,450; no way to earn | Fix | 3 |
| Snack buffs | +35% speed, +25% jump; never expire | Fix | 3 |
