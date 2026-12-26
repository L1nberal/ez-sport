# 04-07 paused on 2026-12-26, before anything was decided

The owner paused the work. Nothing was downloaded, no account made, nothing is public. No question below has been answered.

To ask again:
1. Download flyctl (0.5.42, GitHub superfly/flyctl, 53 MB) and wrangler (4.177.0, npm, about 190 MB unpacked)? Look for newer versions first
2. Put the game online and pay for the server?
3. The name. By DNS nobody had racket-campus, racket-campus-vn, racket-campus-dn or san-cau-da-nang at fly.dev
4. Accounts at Fly.io (with a card) and Cloudflare, made by the owner alone

Prices read that day:
- shared-cpu-1x in the US: 256 MB 2.19 USD, 512 MB 3.69 USD a month. Singapore costs more, estimated 2.80 and 4.70. Traffic 0.04 USD/GB
- Free plan: 5 USD of use a month with a card. Above that the whole month is billed, without a cap. A spend alert only sends an email
- Proposed: 256 MB instead of 512, since 100 people needed 82 to 95 MB. Not yet tried with that limit

The page is at NAME.SUBDOMAIN.workers.dev: `ALLOWED_ORIGINS` in fly.toml needs the subdomain of the account too.
