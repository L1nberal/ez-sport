import { TICK } from '../fixedLoop.ts';
import { MATCH_ABILITY } from '../movement/movement.ts';
import { COURT, type End } from '../match/court.ts';
import { IDEAL_CHARGE, type MatchInput, type MatchState, NO_INPUT, receivingSeat, servingSeat } from '../match/match.ts';
import { draw } from '../match/random.ts';
import { predictFlight } from '../match/shuttle.ts';
import { type Button, REACH_TOP } from '../match/swing.ts';
import type { Skill } from './levels.ts';
import { giveWay, planTeam, type TeamPlan } from './team.ts';

/** Plays one seat. It gets what a person sees, and answers with what a person can press. */
export interface Bot {
  decide(state: MatchState): MatchInput;
  /** Doubles: the bot is playing a shuttle that its partner left. */
  readonly tookOver: boolean;
}

/** What the bot makes of one shuttle that comes towards it. */
interface Plan {
  /** The hit it belongs to. */
  readonly rally: number;
  /** Ticks at which it was hit, and from which the bot reacts. */
  readonly start: number;
  /** Where to stand and when the shuttle is there, as believed. */
  readonly x: number;
  readonly z: number;
  readonly at: number;
  readonly height: number;
  readonly button: Button;
  readonly jump: boolean;
  /** Ticks the press comes too early or too late. */
  readonly slip: number;
  readonly aimX: number;
  readonly aimZ: number;
  /** It will be out: leave it. */
  readonly leave: boolean;
  /** Judged badly, and not noticed on the way. */
  readonly fooled: boolean;
}

const seconds = (s: number) => Math.round(s / TICK);
/** Ticks before the meeting at which a press is best. */
const LEAD = 9;
/** Heights at which the shuttle may be taken, best first. */
const HIGH = 2.45;
const JUMP_HIGH = 2.95;
const SIDE = 0.35;
/** Long rallies make everybody careless. */
const TIRING = 0.06;
const TIRED = 2;
/** How much further off a fooled guess is. */
const FOOLED = 2.6;

export function createBot(skill: Skill, seat: number, first: number): Bot {
  let seed = first | 0;
  const random = () => {
    const next = draw(seed);
    seed = next.seed;
    return next.value;
  };
  /** Around 0, mostly within 1. */
  const about = () => random() + random() + random() - 1.5;

  let plan: Plan | null = null;
  /** A hit that has been seen but not yet understood. */
  let news: { readonly key: number; readonly at: number } | null = null;
  let hold = 0;
  let wait = 0;
  let serve: { readonly button: Button; readonly aim: number; readonly ticks: number } | null = null;
  /** The last picture is used as long as the head has not caught up: nothing newer leaks in. */
  let home = { x: 0, z: 3.7 };
  let team: TeamPlan | null = null;

  const think = (state: MatchState, end: End, key: number): Plan => {
    const { shuttle } = state;
    const { points, landing } = predictFlight(shuttle);
    const me = state.bodies[seat]!.move;
    // A lapse is one clear mistake: late to the swing, far too early, or fooled by the flight.
    const lapse = random() < skill.lapse * (1 + Math.min(TIRED, state.hits * TIRING));
    const kind = random();
    const late = lapse && kind < 0.35;
    const early = lapse && kind >= 0.35 && kind < 0.65;
    const fooled = lapse && kind >= 0.65;
    const speed = Math.sqrt(shuttle.vx ** 2 + shuttle.vy ** 2 + shuttle.vz ** 2);
    const off = skill.misjudge * Math.min(1.6, 0.4 + speed / 45) * (fooled ? FOOLED : 1);
    const [offX, offZ] = [about() * off, about() * off];

    // Walk along the flight and take the first good height that can be reached in time.
    let best = -1;
    let bestScore = -Infinity;
    const run = MATCH_ABILITY.runSpeed * skill.pace;
    for (let i = 1; i < points.length; i++) {
      const p = points[i]!;
      if (p.z * end < 0.25 || p.y > JUMP_HIGH || p.y < 0.15) continue;
      const away = Math.max(0, Math.sqrt((p.x - me.x) ** 2 + (p.z - me.z) ** 2) - 0.7);
      const spare = i * TICK - away / run - 0.12;
      const score = Math.min(0, spare) * 6 + (p.y > REACH_TOP ? 1.2 : p.y / 2.2) - (Math.abs(p.z) > COURT.back + 0.8 ? 1 : 0);
      if (score <= bestScore) continue;
      best = i;
      bestScore = score;
    }
    const at = best < 0 ? points.length - 1 : best;
    let point = points[at]!;
    const high = point.y >= 2.25 && Math.abs(point.z) < 6;
    const jump = high && point.y > REACH_TOP - 0.05 && random() < skill.jump;
    let tick = at;
    if (point.y > HIGH && !jump) {
      // Standing it is taken a little lower.
      while (tick < points.length - 1 && points[tick]!.y > HIGH) tick++;
      point = points[tick]!;
    }

    const depth = Math.abs(point.z);
    const rivals = state.bodies.filter((_, i) => state.config.seats[i]!.side !== state.config.seats[seat]!.side).map((b) => b.move);
    // Two opponents leave open the side on which they do not stand, and in front of the one further back.
    const other = {
      x: rivals.reduce((sum, r) => sum + r.x, 0) / rivals.length,
      z: rivals.reduce((deep, r) => (Math.abs(r.z) < Math.abs(deep) ? r.z : deep), -9 * end),
    };
    const pressed = tick * TICK < 0.55;
    let button: Button;
    if (high && !pressed && random() < skill.smash * (depth < 4.5 ? 1.15 : 0.75)) button = 'smash';
    else if (random() < (Math.abs(other.z) > 4.4 ? 0.62 : 0.3) * (point.y < 0.6 && depth > 3 ? 0.4 : 1)) button = 'drop';
    else button = 'clear';
    if (jump) button = random() < 0.85 ? 'smash' : 'drop';

    const free = other.x > 0.25 ? -1 : other.x < -0.25 ? 1 : random() < 0.5 ? -1 : 1;
    const side = random() < skill.cunning ? free : random() < 0.5 ? -1 : 1;
    const out = landing !== null && (Math.abs(landing.x) > COURT.halfWidth[state.config.mode] || Math.abs(landing.z) > COURT.back);
    const margin = landing ? Math.max(Math.abs(landing.x) - COURT.halfWidth[state.config.mode], Math.abs(landing.z) - COURT.back) : 0;
    return {
      rally: key,
      start: state.tick,
      x: point.x + offX,
      z: point.z + offZ,
      at: state.tick + tick,
      height: point.y,
      button,
      jump,
      slip: Math.round((about() * skill.timing * 1.6 + (late ? -0.24 : early ? 0.17 : 0)) / TICK),
      aimX: side * skill.corners * (0.5 + random() * 0.5),
      aimZ: button === 'smash' ? about() * 0.5 : 0,
      fooled,
      leave: (out && margin > skill.judge * random()) || (!out && margin > -0.12 && random() < skill.judge * 0.25),
    };
  };

  const walk = (state: MatchState, x: number, z: number, pace: number) => {
    const { move } = state.bodies[seat]!;
    const [dx, dz] = [x - move.x, z - move.z];
    const away = Math.sqrt(dx * dx + dz * dz);
    if (away < 0.08) return { moveX: 0, moveZ: 0 };
    const share = (Math.min(1, away * 3) * pace) / away;
    return { moveX: dx * share, moveZ: dz * share };
  };

  const goHome = (state: MatchState, end: End): MatchInput => {
    const pace = skill.pace * (0.35 + 0.6 * skill.recover);
    const place = team?.places[seat];
    if (!place) return { ...walk(state, home.x, home.z * end, pace), jump: false, shot: null };
    // The error of a careless player: not quite back at the place.
    const way = walk(state, place.x + home.x * 0.4, place.z, Math.max(pace, 0.55));
    const partner = state.config.seats.findIndex((s, i) => i !== seat && s.side === state.config.seats[seat]!.side);
    const push = giveWay(state.bodies[seat]!.move, state.bodies[partner]!.move);
    return { moveX: way.moveX + push.x, moveZ: way.moveZ + push.z, jump: false, shot: null };
  };

  const serving = (state: MatchState): MatchInput => {
    if (servingSeat(state) !== seat) return NO_INPUT;
    if (!serve) {
      const singles = state.config.mode === 'singles';
      serve = {
        button: random() < (singles ? 0.7 : 0.25) ? 'clear' : 'drop',
        aim: (random() * 2 - 1) * skill.corners,
        ticks: Math.max(2, IDEAL_CHARGE + Math.round((about() * skill.timing * 1.7) / TICK) + (random() < skill.lapse * 0.25 ? 22 : 0)),
      };
      wait = seconds(0.7 + random() * 0.8);
    }
    if (wait-- > 0) return NO_INPUT;
    const { button, aim, ticks } = serve;
    const end = state.score.ends[state.config.seats[seat]!.side];
    return { moveX: aim * end, moveZ: 0, jump: false, shot: (state.charge?.ticks ?? 0) < ticks ? button : null };
  };

  return {
    get tookOver() {
      return team?.taken === true && team.owner === seat;
    },
    decide(state) {
      const own = state.config.seats[seat]!;
      const end = state.score.ends[own.side];
      if (state.phase !== 'rally') {
        team = null;
        plan = news = null;
        hold = 0;
        if (state.phase === 'serve') return serving(state);
        serve = null;
        return NO_INPUT;
      }
      serve = null;
      const { last } = state;
      if (!last) return NO_INPUT;
      if (state.config.mode === 'doubles') team = planTeam(state, own.side, team);

      if (last.side === own.side) {
        plan = news = null;
        hold = 0;
        if (random() < 0.02) home = { x: about() * (1 - skill.recover), z: 3.7 + about() * (1.2 - skill.recover) };
        return goHome(state, end);
      }
      if (last.serve && receivingSeat(state) !== seat) return NO_INPUT;
      if (team && team.owner !== seat) {
        plan = news = null;
        hold = 0;
        return goHome(state, end);
      }

      const key = state.hits;
      if (plan?.rally !== key) {
        if (news?.key !== key) news = { key, at: state.tick + seconds(skill.reaction * (0.85 + random() * 0.3)) };
        // Until then the bot goes on with what it was doing.
        if (state.tick < news.at) return goHome(state, end);
        plan = think(state, end, key);
      }
      const now = plan;
      if (now.leave) return NO_INPUT;

      // The closer it comes, the better it is seen.
      const { shuttle } = state;
      const left = now.at - state.tick;
      const seen = Math.max(0, 1 - left / 30);
      let [x, z] = [now.x, now.z];
      if (!now.fooled && left > 0 && left < 30) {
        const there = predictFlight(shuttle).points[left];
        if (there) {
          x += (there.x - x) * seen * 0.8;
          z += (there.z - z) * seen * 0.8;
        }
      }
      // The racket arm is on the right as seen facing the net; low shuttles are met in front.
      const stand = { x: x - SIDE * end, z: z + (now.height > 1.8 ? 0.15 : 0.45) * end };
      const jump = now.jump && left <= 14 && left > 8;
      let shot: Button | null = null;
      if (left <= LEAD + now.slip && hold < 8) {
        shot = now.button;
        hold++;
      }
      const aiming = left <= 4 && hold > 0;
      if (left <= LEAD + now.slip) plan = { ...now, rally: key };
      if (aiming) return { moveX: now.aimX, moveZ: now.aimZ, jump, shot };
      return { ...walk(state, stand.x, stand.z, skill.pace), jump, shot };
    },
  };
}
