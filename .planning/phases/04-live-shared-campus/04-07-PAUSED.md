# 04-07: where it stands (2026-12-29)

**Decided by the owner:** the server runs on Render's Free plan, not Fly.io, so that nothing can be charged. No card at Render.

**Still open, ask first:**
1. Putting the code into a private GitHub repository of the owner (Render builds from there). It holds the plans and original-code too, and every commit names the owner's email
2. Downloading wrangler (4.177.0, npm, about 190 MB unpacked)
3. The name. By DNS nobody had racket-campus, racket-campus-dn or san-cau-da-nang at fly.dev; not checked at onrender.com
4. Accounts at Render and Cloudflare, made by the owner alone

**Render Free, read that day:** sleeps after 15 min, wakes in about a minute, 750 h and 5 GB a month, then suspended if there is no card. Updates run the old and the new server side by side for 60 s.

**Ready:** render.yaml (built from a clean copy with the same commands), ADDRESS_HEADER, more frequent tries in the first minute, docs/deploy.md.
**To check after going online:** that `cf-connecting-ip` arrives (otherwise all share one limit of 40 lines), how long waking takes, that wrong origins are refused.
