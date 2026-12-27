import { AnimImg, createSimulator } from '@lvgl-simulator';

declare global {
  interface Window {
    __ready?: boolean;
  }
}

const container = document.querySelector<HTMLDivElement>('#app');
if (!container) {
  throw new Error('Missing #app container element in e2e/fixtures/w6-animimg.html.');
}

const simulator = createSimulator(container, { width: 360, height: 220 });

/** Draws one 32x32 frame: a coloured tile with a dot that moves with the frame number. */
function makeFrame(colour: string, frameNumber: number): HTMLCanvasElement {
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = 32;
  frameCanvas.height = 32;
  const frameContext = frameCanvas.getContext('2d');
  if (!frameContext) {
    throw new Error('The browser could not create a 2D context for an animation frame.');
  }
  frameContext.fillStyle = colour;
  frameContext.fillRect(0, 0, 32, 32);
  frameContext.fillStyle = '#ffffff';
  frameContext.fillRect(4 + frameNumber * 7, 4 + frameNumber * 7, 6, 6);
  return frameCanvas;
}

const frames: HTMLCanvasElement[] = ['#f44336', '#ff9800', '#4caf50', '#2196f3'].map(makeFrame);

/** Builds an AnimImg frozen at `elapsedMs` into its 400 ms pass via its own fake clock. */
function frozenAt(x: number, y: number, elapsedMs: number, repeatCount: number): AnimImg {
  const clock = { now: 0 };
  const anim = new AnimImg({
    x,
    y,
    width: 96,
    height: 96,
    frames,
    durationMs: 400,
    repeatCount,
    now: (): number => clock.now,
  });
  clock.now = elapsedMs;
  return anim;
}

// Frames 0, 1 and 2 from a looping animation, then frame 3 held after a single pass.
[
  frozenAt(12, 12, 0, Infinity),
  frozenAt(132, 12, 150, Infinity),
  frozenAt(252, 12, 250, Infinity),
  frozenAt(12, 120, 5000, 1),
].forEach((anim) => simulator.screen.addChild(anim));

// A stopped animation (autoStart false) shows the first frame; no frames shows the placeholder.
simulator.screen.addChild(
  new AnimImg({ x: 132, y: 120, width: 96, height: 96, frames, autoStart: false }),
);
simulator.screen.addChild(new AnimImg({ x: 252, y: 120, width: 96, height: 96 }));

simulator.renderOnce();
window.__ready = true;
