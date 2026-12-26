# Racket Campus 3D — Đà Nẵng Edition

Browser 3D racket-sports game. Planning lives in `.planning/`; the original prototype in
`original-code/` is a read-only reference.

## Commands

Needs Node 22.18 or newer. Run `npm ci` first.

| Command | What it does |
|---------|--------------|
| `npm run dev` | Client on http://localhost:5180 and server on port 2567 |
| `npm run dev:lan` | Same, with the client also reachable from phones on the same Wi-Fi |
| `npm run build` | Production build of client and server |
| `npm run build:public` | The page for the internet, see `docs/deploy.md` |
| `npm run crowd -- 100 60` | 100 simulated people for 60 seconds, measures the built server |
| `npm start` | Run the built server |
| `npm run typecheck` | Check types in every package |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser tests against the built client (run `npm run build` first) |

## Layout

- `packages/shared` — simulation and protocol; no DOM, no Three.js, no dependencies
- `packages/client` — Three.js client
- `packages/server` — Node server
- `e2e` — browser tests

## Adding packages

npm 10 crashes (`reading 'edgesOut'`) when it resolves `vitest@5.1.0` without a lockfile. `npm ci`
and `npm install` work with the committed lockfile. If adding a package fails, use
`npx npm@11 install <package>`.
