import { type MatchConfig, type Score, serverOf, type Side } from '@racket/shared';
import { el } from './dom.ts';
import { createZoneIcon } from './icons.ts';

export interface Scoreboard {
  show(config: MatchConfig, score: Score): void;
  update(score: Score): void;
  hide(): void;
}

/** Points, games won, and a shuttle beside whoever serves. The own side is always on the left. */
export function createScoreboard(parent: HTMLElement): Scoreboard {
  const sides = ([0, 1] as const).map((side) => {
    const names = el('span', 'score-names');
    const games = el('span', 'score-games', el('i', 'score-game'), el('i', 'score-game'));
    const points = el('span', 'score-points', '0');
    const server = el('span', 'score-server', createZoneIcon('badminton', 22));
    const element = el('div', `score-side score-side-${side}`, server, el('span', 'score-who', names, games), points);
    return { element, names, games, points, server };
  });
  const spoken = el('span', 'sr-only');
  spoken.setAttribute('role', 'status');
  const board = el('div', 'scoreboard glass', ...sides.map((s) => s.element), spoken);
  parent.append(board);
  let shown: Score | null = null;
  let config: MatchConfig | null = null;

  const update = (score: Score) => {
    if (score === shown || !config) return;
    shown = score;
    const turn = serverOf(score);
    // A finished game shows its last points until the next one begins.
    const over = score.winner !== null;
    for (const [i, side] of sides.entries()) {
      const value = String(score.points[i as Side]);
      if (side.points.textContent !== value) {
        side.points.textContent = value;
        side.points.classList.remove('is-new');
        void side.points.offsetWidth; // starts the small jump again
        side.points.classList.add('is-new');
      }
      [...side.games.children].forEach((dot, n) => dot.classList.toggle('is-won', n < score.games[i as Side]));
      side.element.classList.toggle('is-serving', !over && turn.side === i);
      // In a pair the name of the server stands out.
      [...side.names.children].forEach((name, n) => name.classList.toggle('is-server', !over && turn.side === i && turn.player === n));
    }
    spoken.textContent = `${score.points[0]} – ${score.points[1]}`;
  };
  return {
    show(next, score) {
      config = next;
      shown = null;
      for (const [i, side] of sides.entries()) {
        side.names.replaceChildren(...next.seats.filter((s) => s.side === i).map((s) => el('span', 'score-name', s.name)));
      }
      board.classList.toggle('is-pairs', next.mode === 'doubles');
      update(score);
      board.classList.add('is-open');
    },
    update,
    hide: () => board.classList.remove('is-open'),
  };
}
