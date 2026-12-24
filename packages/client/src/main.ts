import { PROTOCOL_VERSION } from '@racket/shared';
import { WebGLRenderer } from 'three';
import './styles.css';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error('Missing #game canvas');

document.documentElement.dataset.protocol = String(PROTOCOL_VERSION);

// Placeholder frame: the campus and its render loop arrive in plan 01-03.
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
renderer.setClearColor(0xdcefff);
renderer.clear();
