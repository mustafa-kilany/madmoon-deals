import { describe, expect, it } from 'vitest';
import { securityHeaders } from './security';

const live = securityHeaders({ nonce: 'abc123', apiUrl: 'https://api.madmoondeals.com/v1', production: true });
const csp = (live['Content-Security-Policy'] ?? '').split('; ');
const directive = (name: string) => csp.find(d => d.startsWith(`${name} `)) ?? '';

describe('the headers on the live site', () => {
  it('runs only our own scripts and the page’s own inline ones', () => {
    expect(directive('script-src')).toBe("script-src 'self' 'nonce-abc123'");
    expect(live['Content-Security-Policy']).not.toContain('unsafe-inline');
    expect(live['Content-Security-Policy']).not.toContain('unsafe-eval');
    expect(directive('default-src')).toBe("default-src 'none'");
  });

  it('talks only to our own API, including its live socket', () => {
    expect(directive('connect-src')).toBe("connect-src 'self' https://api.madmoondeals.com wss://api.madmoondeals.com");
  });

  it('shows pictures from HTTPS, the API and the page itself, never plain HTTP elsewhere', () => {
    expect(directive('img-src')).toBe("img-src 'self' https://api.madmoondeals.com https: data: blob:");
    expect(directive('img-src')).not.toMatch(/(^| )http:/);
  });

  it('can’t be put inside another site’s frame', () => {
    expect(directive('frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(live['X-Frame-Options']).toBe('DENY');
  });

  it('stays on HTTPS', () => {
    expect(csp).toContain('upgrade-insecure-requests');
    expect(live['Strict-Transport-Security']).toMatch(/max-age=31536000/);
  });

  it('allows the location for checkout, and nothing else of the device', () => {
    expect(live['Permissions-Policy']).toBe('camera=(), microphone=(), geolocation=(self), payment=()');
  });
});

describe('on this PC', () => {
  it('built site against the local API: the same policy, without forcing HTTPS', () => {
    const local = securityHeaders({ nonce: 'n', apiUrl: 'http://localhost:4000/v1', production: true });
    expect(local['Content-Security-Policy']).toContain("connect-src 'self' http://localhost:4000 ws://localhost:4000");
    expect(local['Content-Security-Policy']).toContain("img-src 'self' http://localhost:4000 https: data: blob:");
    expect(local['Content-Security-Policy']).not.toContain('upgrade-insecure-requests');
    expect(local['Strict-Transport-Security']).toBeUndefined();
  });

  it('development server: the other headers, no script policy (Vite injects its reload scripts)', () => {
    const dev = securityHeaders({ nonce: 'n', apiUrl: 'http://localhost:4000/v1', production: false });
    expect(dev['Content-Security-Policy']).toBeUndefined();
    expect(dev['X-Content-Type-Options']).toBe('nosniff');
  });
});
