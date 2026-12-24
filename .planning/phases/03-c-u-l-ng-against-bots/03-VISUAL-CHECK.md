# Visual Check: Phase 3

Lobby, guide, serve, rally, smash, point, change of ends, pause, result, doubles and stalls, viewed by the executor. By day and at night at 1440x900, at sunset and night at 844x390, and panels also at 667x331. Taken in headless Chromium on the development Mac.

- `progress/03-08-match.png`, `progress/03-08-phone.png`, `progress/03-07-stalls.png`

## Found and fixed
| Seen | Fixed by |
|---|---|
| During a change of ends the camera went through the side wall: about half a second of plain wall | The way round is narrower beside the court; unit test added |
| The partner stood exactly behind the player and covered them | Partners stand staggered, and the ring under the own character shows through |
| The call after a point covered the opponent | It is now right below the scoreboard |
| The paper after a point was hard to notice | Larger pieces, more of them, thrown higher |
| On a small phone the title of the stall was cut off, and messages lay under the buttons | No picture in that panel on low screens, messages one row lower |
| The guide text ran into "Bỏ qua" on a small phone | Room kept free for the button |

## What remains
- In doubles, name tags of two opponents overlap when one stands in front of the other.
- With a snack panel at 667x331 the buttons touch the lower edge of the card.
- Whether the shuttle is easy to follow was judged from still pictures, not by a person in a fast rally.
- Movement was measured, not watched. How it feels is the owner's part.
