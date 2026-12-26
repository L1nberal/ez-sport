---
phase: 04-live-shared-campus
plan: 06
subsystem: tools, server, client, hosting
tags: [load, network, docker, csp]
provides:
  - "`npm run crowd`, tools/slowLine.ts, e2e option `slow`"
  - Dockerfile, fly.toml, wrangler.jsonc, docs/deploy.md
  - "`npm run build:public`, `_headers`, packages/client/headers.ts"
affects: [04-07, phase-5]
key-decisions:
  - "The preview used by the browser tests sends the same security header as the public page, so every test runs under it"
  - "The public page is built apart into dist-public with the address from .env.public; without it the build stops"
  - "Updates go page first, server second (the plan said the other way round)"
requirements-completed: []
completed: 2026-12-26
status: complete
---

# Phase 4 Plan 06: Ready for the Road

**Measured with 100 people and on bad networks, and packed for both hosts. Nothing is public yet.**

## Load (this Mac, built server)
| | Result | Limit |
|---|---|---|
| 100 people, 45 s | 3 to 5 % of one core, 82 MB | 25 %, 200 MB |
| Between two updates | median 100 ms, 99 % within 105 ms | |
| From sending to seeing | median 50 to 90 ms, 99 % within 104 ms | 60 ms, see below |
| Traffic to each person | 2.91 kB/s, calculated 2.85 (22 of 40 moving) | within 20 % |
| About 1000 visitors in 50 s | 84 to 95 MB, 84 MB at the end | steady |
| Lines lost | 0 | |

**The limit of 60 ms was not met and cannot be:** positions wait up to 100 ms for the next update (D-04). The server adds about 5 ms to that.

## Rehearsal
- Container with 512 MB and one core, page on another address with the security header, 2 browsers and 30 simulated people: no console message, 79 MB
- Container restarted: 0.5 s, both people back together after 5.4 s. Stops with exit code 0 in 0.2 s
- Built from an image that was already on this computer; nothing was installed

## Verified
- Unit tests: 421 passed. Browser tests: 254 passed, 18 skipped, 0 failed; runs of 30 seconds: 8 passed, median 59.9 fps
- Pictures and movement on a slow network: 04-VISUAL-CHECK.md

## Found and Fixed
- After a pause of the network people leapt up to 0.9 m in one frame. Now they catch up with at most 12 m/s more than they walk

## Deviations from Plan
- Page before server: open pages then hear of the new version as soon as the server is back. The other way round old pages play alone until the page is out
- `_headers` is written by the build, because it contains the address of the server
- No robots.txt: it would keep search engines from reading `noindex`
- Connection limit 300 instead of 220 at the host, so that the server itself can say that it is full

## Not Tried
- Fly.io and Cloudflare themselves: settings follow their documentation of 2026-12-26 but no host has read them
- Real phones and mobile networks. How long an update takes at Fly.io; if longer than 6 s people are alone for a moment and then come back

## For 04-07
- The names in fly.toml and wrangler.jsonc are placeholders; `.env.public` does not exist yet
- `fly deploy --ha=false`, or there are two campuses
