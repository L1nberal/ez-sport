import { COURT, type End, type MatchEvent, type MatchState } from '@racket/shared';
import type { Sound } from '../audio/sound.ts';

/** From one foot to the other, for the short legs of the hall. */
const FOOTFALL = 1.5;
/** Shoes squeak when somebody brakes from this speed (m/s) to that one. */
const BRAKE = { from: 3.6, to: 2.4 };
/** The other half of the court is further away. */
const FAR = 0.65;

export interface CourtSounds {
  heard(events: readonly MatchEvent[], before: MatchState, state: MatchState, me: number): void;
  /** The people around hold their breath when it matters: `tension` from 0 to 1. */
  room(tension: number): void;
}

/** What is heard on the court, from where the player stands. */
export function createCourtSounds(sound: Sound): CourtSounds {
  const walked: number[] = [];
  const fast: boolean[] = [];
  const vary = () => 0.95 + Math.random() * 0.1;

  return {
    heard(events, before, state, me) {
      const { config, score, bodies } = state;
      const side = config.seats[me]!.side;
      const end: End = before.score.ends[side];
      const pan = (x: number) => ((x * end) / (COURT.halfWidth.doubles)) * 0.5;
      const near = (z: number) => (z * end > 0 ? 1 : FAR);

      bodies.forEach(({ move, swing }, seat) => {
        const old = before.bodies[seat]!;
        const from = { pan: pan(move.x), gain: near(move.z) * (seat === me ? 1 : 0.7) };
        if (swing && !old.swing) sound.play('swing', { ...from, pitch: vary() });
        const moved = Math.hypot(move.x - old.move.x, move.z - old.move.z);
        if (moved > 1) return; // put somewhere else
        if (old.move.grounded && !move.grounded) sound.play('jump', from);
        if (!old.move.grounded && move.grounded) sound.play('land', from);
        if (move.grounded) walked[seat] = (walked[seat] ?? 0) + moved;
        if (walked[seat]! > FOOTFALL) {
          walked[seat] = 0;
          sound.play('step', { ...from, pitch: 1.1 * vary() });
        }
        const speed = Math.hypot(move.vx, move.vz);
        if (speed > BRAKE.from) fast[seat] = true;
        else if (fast[seat] && speed < BRAKE.to) {
          fast[seat] = false;
          if (Math.random() < 0.6) sound.play('squeak', { ...from, pitch: 0.85 + Math.random() * 0.35 });
        }
      });

      for (const event of events) {
        switch (event.type) {
          case 'serve':
            sound.play('serve', { pan: pan(event.at.x), gain: near(event.at.z), pitch: vary() });
            break;
          case 'hit': {
            const cue = event.kind === 'smash' ? 'smash' : event.kind === 'drop' ? 'drop' : 'clear';
            // A clean hit is louder, and a faster one a little higher.
            sound.play(cue, { pan: pan(event.at.x), gain: near(event.at.z) * (0.6 + 0.4 * event.quality), pitch: vary() * (event.kind === 'drive' ? 1.12 : 1) });
            break;
          }
          case 'net':
            sound.play('net', { pan: pan(event.at.x) });
            break;
          case 'floor':
            sound.play('floor', { pan: pan(event.x), gain: near(event.z), pitch: vary() });
            break;
          case 'feed':
            sound.play('feed', { gain: FAR });
            break;
        }
      }

      if (config.practice) return;
      const point = events.find((e) => e.type === 'point');
      if (!point) return;
      // One melody for the greatest thing that happened, and hands for a good rally.
      const mine = point.winner === side;
      const over = events.some((e) => e.type === 'over');
      if (over) sound.play(score.winner === side ? 'matchWon' : 'matchLost');
      else if (events.some((e) => e.type === 'game')) sound.play(mine ? 'gameWon' : 'gameLost');
      else sound.play(mine ? 'pointMine' : 'pointTheirs');
      const joy = Math.min(1, before.hits / 14);
      if (over) sound.play('ovation');
      else sound.play('applause', { gain: 0.35 + 0.65 * joy });
      if (over || joy > 0.6 || before.last?.kind === 'smash') sound.play('roar', { gain: over ? 1 : 0.4 + 0.5 * joy });
    },
    room(tension) {
      sound.around({ murmur: 1 - 0.65 * tension });
    },
  };
}
