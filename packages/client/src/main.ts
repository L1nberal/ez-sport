import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/800.css';
import { PROTOCOL_VERSION } from '@racket/shared';
import { startGame } from './game.ts';
import './styles.css';

const stage = document.querySelector<HTMLElement>('#stage');
const ui = document.querySelector<HTMLElement>('#ui');
if (!stage || !ui) throw new Error('The page is missing #stage or #ui');

document.documentElement.dataset.protocol = String(PROTOCOL_VERSION);
void startGame(stage, ui);
