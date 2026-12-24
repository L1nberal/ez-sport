import { expect, type Page } from '@playwright/test';
import { place, press } from './game.ts';

/** Walks to the badminton hall and opens its panel. */
export async function openLobby(page: Page, isMobile: boolean): Promise<void> {
  await place(page, 0, -13);
  await press(page.locator('.prompt .action'), isMobile);
  await expect(page.locator('.panel.is-open')).toBeVisible();
}

export const inHall = (page: Page) => expect(page.locator('html')).toHaveAttribute('data-place', 'hall', { timeout: 20_000 });

export interface Seen {
  swings: number;
  hits: string[];
  jumps: number;
}

/**
 * Plays inside the page like a person: walks to where the shuttle comes down and presses in time.
 * `shots` are used in turn. Keys for walking; keys or the buttons on the screen for shots.
 */
export async function autoplay(page: Page, shots: readonly ('clear' | 'drop' | 'smash')[], buttons: boolean, jump = false): Promise<void> {
  await page.evaluate(
    ({ shots, buttons, jump }) => {
      const seen: Seen = { swings: 0, hits: [], jumps: 0 };
      (window as unknown as { seen: Seen }).seen = seen;
      const KEY = { clear: 'KeyJ', drop: 'KeyK', smash: 'KeyL' };
      const down = new Set<string>();
      const key = (code: string, on: boolean) => {
        if (down.has(code) === on) return;
        if (on) down.add(code);
        else down.delete(code);
        window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true }));
      };
      const shoot = (shot: keyof typeof KEY) => {
        if (!buttons) {
          key(KEY[shot], true);
          setTimeout(() => key(KEY[shot], false), 70);
          return;
        }
        const button = document.querySelector(`.shot-${shot}`)!;
        const finger = { pointerId: 77, pointerType: 'touch', bubbles: true };
        button.dispatchEvent(new PointerEvent('pointerdown', finger));
        setTimeout(() => button.dispatchEvent(new PointerEvent('pointerup', finger)), 70);
      };
      let swinging = false;
      let hits = 0;
      let turn = 0;
      let last = 0;
      window.setInterval(() => {
        const match = window.__game!.match;
        if (!match || match.phase !== 'rally' || !match.last) return;
        const body = match.bodies[0]!;
        const end = match.score.ends[0];
        if (body.swing && !swinging) seen.swings++;
        swinging = body.swing !== null;
        if (match.last.side === 0) {
          if (match.hits !== hits && match.hits > 0) {
            seen.hits.push(match.last.kind);
            if (body.move.y > 0.15) seen.jumps++;
          }
          hits = match.hits;
          for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']) key(code, false);
          return;
        }
        hits = match.hits;
        let { x, y, z, vx, vy, vz } = match.shuttle;
        const shot = shots[turn % shots.length]!;
        for (let i = 0; i < 400 && (y > 1.8 || vy > 0) && y > 0; i++) {
          const keep = 1 / (1 + (0.2122 * Math.hypot(vx, vy, vz)) / 60);
          [vx, vy, vz] = [vx * keep, vy * keep - 9.81 / 60, vz * keep];
          [x, y, z] = [x + vx / 60, y + vy / 60, z + vz / 60];
        }
        const right = (x - body.move.x) * end;
        const back = (z - body.move.z) * end;
        key('KeyD', right > 0.25);
        key('KeyA', right < -0.25);
        key('KeyS', back > 0.25);
        key('KeyW', back < -0.25);
        const near = Math.hypot(match.shuttle.x - body.move.x, match.shuttle.z - body.move.z) < 1.2;
        const high = match.shuttle.y;
        key('Space', jump && near && high < 4.3 && match.shuttle.vy < 0);
        if (near && high < (jump ? 4 : 3.5) && !body.swing && body.rest === 0 && performance.now() - last > 500) {
          last = performance.now();
          shoot(shot);
          turn++;
        }
      }, 8);
    },
    { shots, buttons, jump },
  );
}
export const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: Seen }).seen);
