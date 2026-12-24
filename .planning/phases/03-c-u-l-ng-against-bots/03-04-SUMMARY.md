---
phase: 03-c-u-l-ng-against-bots
plan: 04
subsystem: shared-bots
tags: [bots, levels, tuning, arena]
provides:
  - createBot, BOT_LEVELS, Skill, playMatches, npm run bots
  - createLocalSession plays every seat without a person
affects: [03-05, 03-06, phase-5-server]
tech-stack:
  added: []
  patterns: [bots answer with the same MatchInput as people, levels are numbers in one table, balance is measured and not guessed]
key-decisions:
  - "Levels differ in reaction, judgement, timing, choice of shots and placing; not in running speed beyond what people have"
  - "A lapse is one clear mistake: too late, far too early, or fooled by the flight. It is more likely in long rallies"
requirements-completed: [BOT-02]
completed: 2026-12-25
status: complete
---

# Phase 3 Plan 04: Bots

**Three levels that play with the same buttons and the same legs as people, tuned in thousands of matches.**

## Verified
`npm run bots -- 200`, the first player's share of wins and points:

```
newcomer  - easy    wins  70 %  points  53 %  rally 10.0  ended inside  77 %  18.1 min  clear 57 drive 3 drop 31 smash 10
newcomer  - medium  wins   0 %  points  18 %  rally  8.2  ended inside  81 %   8.6 min  clear 51 drive 4 drop 29 smash 16
newcomer  - hard    wins   0 %  points  17 %  rally  7.1  ended inside  77 %   7.7 min  clear 49 drive 5 drop 30 smash 17
practised - easy    wins 100 %  points  84 %  rally  7.7  ended inside  81 %   8.0 min  clear 50 drive 4 drop 30 smash 16
practised - medium  wins  73 %  points  53 %  rally 11.1  ended inside  71 %  17.5 min  clear 48 drive 5 drop 28 smash 20
practised - hard    wins  33 %  points  47 %  rally 10.3  ended inside  65 %  16.0 min  clear 45 drive 5 drop 29 smash 20
medium    - easy    wins 100 %  points  83 %  rally  8.7  ended inside  82 %   8.9 min  clear 52 drive 3 drop 30 smash 14
hard      - medium  wins  82 %  points  56 %  rally 10.8  ended inside  66 %  16.5 min  clear 47 drive 5 drop 29 smash 19
easy      - easy    wins  53 %  points  51 %  rally 10.7  ended inside  75 %  18.9 min  clear 59 drive 2 drop 32 smash 7
medium    - medium  wins  47 %  points  49 %  rally 11.6  ended inside  72 %  18.4 min  clear 49 drive 4 drop 29 smash 18
hard      - hard    wins  50 %  points  50 %  rally 10.1  ended inside  60 %  16.8 min  clear 45 drive 6 drop 31 smash 19

fastest run 5.20 m/s, highest jump 0.61 m
```

- Every target of the plan is met in this table. 'newcomer' and 'practised' are stand-ins with set reactions and errors: they are not people. Whether 'Dễ' feels easy is for the owner to say in 03-08.
- Speed and jumps of all bodies in all these matches stay within MATCH_ABILITY
- A bot answers a new shot only after its reaction time; same seed, same match; a decision takes under 0.2 ms
- All unit tests, typecheck and build pass. Browser tests were not run again: nothing in the browser uses bots yet

## Deviations from Plan
- Lapse shares are 0.36, 0.39 and 0.55 instead of 0.22, 0.10 and 0.04. With the planned values two equal bots hit the shuttle 30 to 60 times in a rally, because early swings are forgiven (C-05) and the court is quickly crossed. The share for 'Khó' is the highest because everything else about it is better.
- Bots run at 65 to 74 percent of full speed for the same reason.
- `createBot` takes a Skill, not the name of a level, so that stand-ins can use it.
- Not only levels.ts was changed while tuning: bot.ts aimed the wrong way at the far end, and lapses had no effect.
- 'Máy' names and marks come with the scoreboard in 03-05.

## Known Limits
- A match between equal players takes 16 to 19 minutes of play. That is long for a browser game; the owner may want shorter games.
- Bots in doubles do not share the court yet: 03-06.

