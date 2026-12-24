# Visual Check: Phase 2

18 pairs, prototype on the left and the game on the right: spawn, plaza, north gate, cầu lông, stall and character close up, by day, at sunset and at night. All viewed by the executor. Owner, 2026-12-24, not on a phone: "Mượt và đẹp" (smooth and beautiful).

- `progress/02-07-day.png`, `progress/02-07-sunset.png`, `progress/02-07-night.png`

Taken in headless Chromium on the development Mac. The prototype was opened as a local file. At the north gate its camera stands inside the badminton hall, so that pair shows only the back of a wall on the left.

## Found and fixed
| Seen | Fixed by |
|---|---|
| Next to a wall only the top of the player's head was in the picture | The camera keeps 4 m distance, goes into the building, and the building opens up in front of the player |
| Gate columns, garden lamps and trees could hide the player | They become see-through where the player is behind them |
| Faces were dark at night | People get a warm share of the lamplight |
| The river changed at once when the mirror was switched off | The two kinds of water fade into each other in one second |
| Garden lamps stayed dark in the evening (caused by the see-through change) | Their copy of the material follows the shared light level; unit test added |

## Look and Motion Targets
| Target | Result |
|---|---|
| Moods cross-fade over 1.5 s, no frame over 50 ms after the first change | Yes, at the limit: the slowest frame in a 30 s run through all moods is recorded in 02-07-SUMMARY.md |
| Night is bright enough to read faces and paths | Yes |
| Landmarks recognisable as silhouettes, from spawn and north gate | Yes from both, but at the north gate the dragon and the wheel are above the picture until the player looks up |
| Water moves, reflects the mood, is never one flat colour | Yes for the river. Exception: the fountain basin is close to one flat blue |
| Phase 1 shape language | Yes |
| UI easing, durations and glass style | Yes |

## Motion
- 30 s runs on the Mac, 1440x900, full detail: day, sunset and night each 59.9 fps median, slowest frame 33 ms.
- Changing the detail was measured frame by frame with a still camera: brightness moves by about 1 percent, with no flash and no black frame.
- Shadow shimmer and popping were judged from still pictures and those measurements, not by a person watching the game move. This is part of the owner's check.

## What remains
- See-through things show a fine dot pattern, visible when a lamp stands right in front of the camera.
- In about half of the first camera drags after loading, one frame takes 33 ms instead of 17. Everything is now drawn once while loading, which removed the 50 ms cases in the runs made for this; the rest was not explained.
- On the lowest detail level only the player has a real shadow, and trees and bushes have visible corners.
