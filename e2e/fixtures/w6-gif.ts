import { Gif, createSimulator } from '@lvgl-simulator';

declare global {
  interface Window {
    __ready?: boolean;
    __gifError?: string;
  }
}

const container = document.querySelector<HTMLDivElement>('#app');
if (!container) {
  throw new Error('Missing #app container element in e2e/fixtures/w6-gif.html.');
}

const simulator = createSimulator(container, { width: 360, height: 220 });

/** Builds a Gif of the fixture file frozen `elapsedMs` into playback by its own fake clock. */
function frozenAt(
  x: number,
  y: number,
  elapsedMs: number,
): {
  gif: Gif;
  loaded: Promise<void>;
} {
  const clock = { now: 0 };
  let resolveLoaded: () => void = () => {};
  let rejectLoaded: (error: Error) => void = () => {};
  const loaded = new Promise<void>((resolve, reject) => {
    resolveLoaded = resolve;
    rejectLoaded = reject;
  });
  const gif = new Gif({
    x,
    y,
    width: 96,
    height: 96,
    src: '/w6-anim.gif',
    now: (): number => clock.now,
    onLoad: () => {
      // Playback starts at load; move the clock so the frame at `elapsedMs` shows.
      clock.now = elapsedMs;
      resolveLoaded();
    },
    onError: rejectLoaded,
  });
  return { gif, loaded };
}

// The GIF has frames of 100, 300 and 200 ms. Elapsed 50 -> frame 0, 200 -> frame 1, 450 -> frame 2.
const players = [frozenAt(12, 12, 50), frozenAt(132, 12, 200), frozenAt(252, 12, 450)];
players.forEach((player) => simulator.screen.addChild(player.gif));
// Never given a source: draws the placeholder.
simulator.screen.addChild(new Gif({ x: 12, y: 120, width: 96, height: 96 }));

Promise.all(players.map((player) => player.loaded))
  .then(() => {
    simulator.renderOnce();
    window.__ready = true;
  })
  .catch((error: unknown) => {
    window.__gifError = error instanceof Error ? error.message : String(error);
    window.__ready = true;
  });
