import { describe, expect, it } from 'vitest';
import { paymentProvider } from '@app/services/payments';
import { cardNumberComplete, testCardsAllowed, tokenizeCard } from './card';

describe('the saved card’s test token', () => {
  it('is the app’s own token for the same card', async () => {
    for (const number of ['4242 4242 4242 4242', '5555-5555-5555-4444', '6011000990139424', '4000000000000002']) {
      expect(tokenizeCard(number)).toBe(await paymentProvider.tokenizeCard(number));
    }
  });

  it('never carries the card number', () => {
    const token = tokenizeCard('4242 4242 4242 4242');
    expect(token).toBe('mock_visa_4242');
    expect(token).not.toMatch(/\d{5,}/);
  });

  it('needs 12 digits, as the app', () => {
    expect(cardNumberComplete('4242 4242 424')).toBe(false);
    expect(cardNumberComplete('4242 4242 4242')).toBe(true);
    expect(() => tokenizeCard('4242')).toThrow();
  });

  it('is allowed in development (and in the browser tests’ build only)', () => {
    expect(testCardsAllowed()).toBe(true);
  });
});
