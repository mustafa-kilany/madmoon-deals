// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SETTLE_MS, useIsComputer } from './useIsComputer';

/** A pretend screen: its width decides the query, and a change tells the listeners, as a browser does. */
function fakeScreen(width: number) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const screen = {
    width,
    resize(to: number) {
      screen.width = to;
      listeners.forEach(listener => listener({ matches: to >= 1024 } as MediaQueryListEvent));
    },
  };
  window.matchMedia = ((q: string) => ({
    get matches() {
      return screen.width >= 1024;
    },
    media: q,
    addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) => listeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
  return screen;
}

describe('useIsComputer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('knows a phone at once', () => {
    fakeScreen(390);
    const { result, unmount } = renderHook(() => useIsComputer());
    expect(result.current).toBe(false);
    unmount();
  });

  it('keeps a computer a computer through a moment under 1024 px, and lets go once it stays narrow', () => {
    const screen = fakeScreen(1280);
    const { result, unmount } = renderHook(() => useIsComputer());
    expect(result.current).toBe(true);
    act(() => screen.resize(800));
    act(() => vi.advanceTimersByTime(SETTLE_MS - 100));
    expect(result.current).toBe(true);
    act(() => screen.resize(1280)); // back before the moment passed (a picture of the whole page, a dragged window)
    act(() => vi.advanceTimersByTime(SETTLE_MS * 2));
    expect(result.current).toBe(true);
    act(() => screen.resize(390));
    act(() => vi.advanceTimersByTime(SETTLE_MS));
    expect(result.current).toBe(false);
    act(() => screen.resize(1440));
    expect(result.current).toBe(true);
    unmount();
  });
});
