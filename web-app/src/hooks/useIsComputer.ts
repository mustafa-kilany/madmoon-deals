import { useSyncExternalStore } from 'react';

// Is this a computer's screen (DESIGN.md §3.1: 1024 px and up, Tailwind's `lg:`)? Business RFPs (PLAN.md W10)
// are for computers only. The website's server can't know the screen, so it answers `undefined`, and so
// does the browser's first render (the page must match the server's, PATTERNS.md §4.5); the real answer
// comes right after.
//
// It then follows the window, but a computer turns into "not a computer" only once the window has stayed
// narrow for a moment (SETTLE_MS): while a window is dragged, or a browser takes a picture of the whole
// page, it can pass under 1024 px for an instant, and a page someone is filling in must not vanish for that.

export const COMPUTER_QUERY = '(min-width: 1024px)';
export const SETTLE_MS = 500;

let current: boolean | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

const query = () => window.matchMedia(COMPUTER_QUERY);
const set = (value: boolean) => {
  if (current === value) return;
  current = value;
  listeners.forEach(listener => listener());
};
const onChange = (event: MediaQueryListEvent) => {
  clearTimeout(timer);
  if (event.matches) set(true);
  else timer = setTimeout(() => set(false), SETTLE_MS);
};

function subscribe(listener: () => void) {
  if (listeners.size === 0) query().addEventListener('change', onChange);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    query().removeEventListener('change', onChange);
    clearTimeout(timer);
    current = undefined; // read afresh next time
  };
}

function snapshot(): boolean {
  current ??= query().matches;
  return current;
}

export function useIsComputer(): boolean | undefined {
  return useSyncExternalStore(subscribe, snapshot, () => undefined);
}
