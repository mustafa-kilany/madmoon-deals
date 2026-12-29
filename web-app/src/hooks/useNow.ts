// One clock for every countdown on the page, like the app's frontend/src/hooks/useNow.ts: a single
// 1-second timer, running only while something shown uses it and paused while the tab is hidden.
// Pieces subscribe to exactly what they show, so a grid of auctions redraws its countdown labels each
// second, never the whole page.
//
// On the server, and in the browser's first render, the time is the moment the page was made: the
// countdown keeps the server's text until the page has started (TimeLeft, suppressHydrationWarning).
import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
let now = Date.now();
let timer: ReturnType<typeof setInterval> | undefined;

function tick() {
  now = Date.now();
  listeners.forEach(listener => listener());
}

function start() {
  if (timer || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return;
  tick();
  timer = setInterval(tick, 1000);
}

function stop() {
  clearInterval(timer);
  timer = undefined;
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!listeners.size) return;
    if (document.visibilityState === 'visible') start();
    else stop();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) stop();
  };
}

const getNow = () => now;
// The browser: when this tab loaded the page, for its first render. The server: now, for each page it
// sends (a time kept from when the server started would draw an auction that has since ended as open).
const pageMadeAt = Date.now();
const getServerNow = () => (typeof window === 'undefined' ? Date.now() : pageMadeAt);

/** The current time (ms), updated every second. Redraws the caller each second. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, getNow, getServerNow);
}

const noSubscription = () => () => {};

/** Whether `endsAt` has passed; redraws the caller only when that flips (a card's "Bid now"). */
export function useHasEnded(endsAt: number | undefined): boolean {
  return useSyncExternalStore(
    endsAt === undefined ? noSubscription : subscribe,
    () => endsAt !== undefined && endsAt <= now,
    () => endsAt !== undefined && endsAt <= getServerNow(),
  );
}
