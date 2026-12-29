// The server draws each page at its own moment (W5.3): an auction that ended after the server started is
// drawn as ended, as the browser will draw it, so the page starts without a hydration error.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { useHasEnded, useNow } from './useNow';

function Probe({ endsAt }: { endsAt: number }) {
  const now = useNow();
  return (
    <p>
      {useHasEnded(endsAt) ? 'ended' : 'open'} {now >= endsAt ? 'after' : 'before'}
    </p>
  );
}

describe('the time a page is drawn at, on the server', () => {
  it('is the moment of that page, not when the server started', async () => {
    await new Promise(resolve => setTimeout(resolve, 30));
    const endedJustNow = Date.now() - 5; // after this module was loaded, before this page
    expect(renderToString(<Probe endsAt={endedJustNow} />)).toBe('<p>ended<!-- --> <!-- -->after</p>');
    expect(renderToString(<Probe endsAt={Date.now() + 60_000} />)).toBe('<p>open<!-- --> <!-- -->before</p>');
  });
});
