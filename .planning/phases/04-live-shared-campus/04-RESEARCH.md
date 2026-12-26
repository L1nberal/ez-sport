# Phase 4: Live Shared Campus - Research

**Researched:** 2026-12-26
**Sources:** project research (ARCHITECTURE, PITFALLS 21 to 24 and 29); Phase 1 to 3 code; npm registry; Fly.io docs (pricing, configuration, request headers, regions); DigitalOcean and Render price pages; Cloudflare docs (static assets billing, Pages headers); ping from the development Mac
**Confidence:** HIGH for code facts and package facts; MEDIUM for prices (read on 2026-12-26, may change); LOW for delay on phones and how the campus feels with real people until tried

## Decisions

Planning assumptions. The owner can change any of them.

| ID | Decision | Why |
|----|----------|-----|
| D-01 | Game files on Cloudflare (Workers static assets), game server on Fly.io in Singapore | Two places, so the game still opens when the server is down (ONL-03). See "Where It Runs" |
| D-02 | Own small protocol over WebSocket with the package `ws` on the server; the browser needs nothing. This replaces the earlier idea of Colyseus | `ws` is one MIT package without dependencies (158 kB). Colyseus 0.18 brings more than a dozen packages and a 6 MB browser SDK, and has moved its API in each recent version. Our matches already have their own simulation and events, which Phase 5 runs on the server |
| D-03 | The campus trusts positions within limits: the client sends where it is, the server limits speed and area. No prediction, no rollback | Nothing can be won in the campus. Matches in Phase 5 are decided by the server |
| D-04 | 10 updates a second; others are drawn 250 ms late and glide between updates (200 ms until 04-02) | A position can wait up to 100 ms for the next update; 250 ms leaves room for jitter |
| D-05 | A channel holds 40 people. New players go to the fullest one with room, and can change channel in a panel | People should meet, and friends must be able to find each other |
| D-06 | Near people are drawn in full: up to 24 on high, 14 on phones, 8 at the lowest detail. The rest are dots on the minimap | Keeps the frame rate |
| D-07 | Players walk through each other | Nobody can block a door |
| D-08 | Who is in the hall leaves the campus but still counts as online | No standing dolls, no double presence (Pitfall 22) |
| D-09 | An offensive name is refused in the studio and, for changed clients, replaced by a random one on the server | ONL-09 |
| D-10 | Only name, look and position leave the browser. `guestId`, coins and saves never do. The server writes no names or addresses to its log and stores nothing | Privacy; also keeps the legal note of Phase 5 simple |
| D-11 | Search engines are told to stay away until Phase 5 | The address must not be announced before the legal note is on file |
| D-12 | No chat, no emotes | Out of scope, v2 |

## Where It Runs

Delay from the development Mac on 2026-12-26 (8 pings each, average): Singapore 46 ms, Seoul 62 ms, Tokyo 64 ms (Vultr test hosts). A Vietnamese hosting company's own website answered in 18 ms; where that machine stands is unknown. Repeat from a phone on 4G before Phase 5.

| Choice for the server | Price a month | For | Against |
|---|---|---|---|
| **Fly.io, Singapore** (recommended) | 512 MB: 3.69 USD in the US regions, Singapore costs more (1 GB: 8.50 instead of 6.70), so about 4.70 estimated. Traffic 0.04 USD/GB. The Free plan covers 5 USD of use a month once a card is added | HTTPS address without buying a domain, one command to update | A card is needed |
| Render, Singapore | 7 USD, 5 GB traffic, then 0.15 USD/GB | Simple | Dearer; traffic runs out soon |
| DigitalOcean, Singapore | 4 to 6 USD, 500 to 1000 GB traffic | Fixed price | Needs a domain, own certificates and updates |
| Server in Vietnam | about 80,000 to 200,000 VND (price overviews, not checked with the companies) | Shortest delay; may matter for the law | Needs a domain and own upkeep; no provider checked |

The server is one ordinary container, so moving it is an address in the settings, not a rewrite.

Static files: Cloudflare states that requests to static assets are free and unlimited. No domain is needed (`*.workers.dev`).

**Traffic, calculated.** One moving person is 13 bytes in an update; 10 updates a second.

| People moving in one channel | To each | From the server | Cost an hour |
|---|---|---|---|
| 10 | 1.2 kB/s | 12 kB/s | under 0.01 USD |
| 40 | 5.1 kB/s | 203 kB/s = 0.7 GB/h | about 0.03 USD |

A full channel all day and night for a month would be about 530 GB or 21 USD. Whoever stands still costs nothing. Network headers come on top of these numbers; 04-06 measures the real traffic. Cells by distance (Pitfall 21) are not needed at 40 people.

## Protocol

Text messages are JSON, checked field by field; positions are binary. Everything lives in `shared/src/protocol`, so both sides share one reader. A reader returns null for anything odd and never throws.

| Direction | Message | Content |
|---|---|---|
| to server | `hello` | protocol, build, name, look, wanted channel (optional), here or away |
| to server | `me` | name, look |
| to server | `here` / `away` | back in or gone from the campus |
| to server | pose, binary | x, z, height, facing, on the ground, own time, standing still; only while something changes |
| to client | `welcome` | own id, name as shown, channel, everybody here |
| to client | `join`, `leave`, `me` | one person |
| to client | `online` | total and people per channel; at least every 5 s, so silence means a lost line |
| to client | poses, binary | everybody who moved |
| to client | `refused` | `outdated`, `full` or `busy` |

Pose: id u16, x and z i16 in cm, height u16 in cm (a jump with trà tắc rises 3.1 m), facing i16, flags u8, time u16 in ms on the clock of whoever moves = 13 bytes. Close codes: 4000 outdated, 4001 full, 4002 too many messages, 1012 restart.

Limits: message 1 kB; 30 messages a second with a reserve of 60; name or look twice a second, the last one counts; 40 connections per address (schools and mobile networks share one); 200 in all; `hello` within 5 s.

## Code Facts That Shape the Plans

- `createChibi` shares bodies and faces by look, but has no way to free one person. `setPlain` keeps its bodies for people whose look never changes; other players do change.
- `createNameTag` already has `dispose`. Tags fade out between 22 and 30 m.
- `campus.ts` has 442 lines: other players get their own module and `campus.ts` only calls it.
- `game.ts` stops drawing when the tab is hidden, while messages still arrive: on return the newest state counts, not the backlog.
- `import('./scenes/hall.ts')` loads a file with a hash in its name. After an update an old tab no longer finds it: that is the real case of LNC-03.
- The browser tests run without a server. That stays: they prove ONL-03. A failed WebSocket writes an error to the console and `smoke.spec.ts` allows none, so the client first asks `/health` and connects only after a correct answer.
- `cleanNickname` and `parseLook` accept anything and are ready for the server.
- The protocol version and `/health` exist since 01-01.

## Budgets

| What | Limit |
|---|---|
| Desktop with 40 in the channel | 60 fps, no frame over 50 ms when somebody arrives |
| Phone settings with 40 in the channel | campus budget of Phase 2 plus 60 draw calls; 30 fps to be measured on a phone |
| Client code added | 15 kB gzip |
| Server, 100 connections moving | under 25 % of one core on the Mac, under 200 MB |

## Review Focus

Situations the requirements do not mention but players will meet. Each has a test in the plan named.

- The line drops for ten seconds in the middle of walking, on a train or lift: others vanish cleanly, one's own walk never stutters, and nobody appears twice afterwards (04-02)
- A phone is locked for five minutes and opened again: no burst of old movement, the campus is live within a few seconds (04-02)
- The same person opens the game in two tabs: two characters, no fighting over the save (04-04)
- A name that contains a harmless word that looks like a bad one ("Lớn", "Các", "Đủ") is accepted (04-01)
- The game is updated while somebody plays a match: the match can be finished, then the question to refresh appears once and not in a loop (04-05)

## Pitfalls That Apply

From `.planning/research/PITFALLS.md`: 12 (hitches when somebody arrives), 21 (one room), 22 (changing places), 24 (servers that sleep), 29 (names).

## Package Legitimacy Audit

| Package | Version | Licence | Dependencies | Where |
|---|---|---|---|---|
| `ws` | 8.23.4 | MIT | none | server |
| `@types/ws` | 8.18.2 | MIT | `@types/node`, already there | development only |

For going public (04-07), only after the owner says yes: `flyctl` (program by Fly.io) and `wrangler` (npm, by Cloudflare). Sizes and versions are to be read and named when asking.
