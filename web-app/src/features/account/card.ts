// The saved card's token, like the app's frontend/src/services/payments/index.ts: the card number turns
// into the app's development test token "mock_<brand>_<last4>", which the test API's pretend provider
// knows (PAYMENT_MODE=fake). The number itself never reaches Madmoon Deals' API (S3.2). The real
// provider's own card fields replace this when D2 is chosen.
//
// The app's tokenizer can't be used as it is: it reads the app's debug flag, which a built website
// always has off, and the browser tests run on a build. So the test build (VITE_E2E, e2e/run.cjs) counts
// as development here too. card.test.ts keeps the two tokens the same.

/** Test cards can be saved: the development server and the browser tests' build, never a real build. */
export const testCardsAllowed = (): boolean => __DEV__ || import.meta.env.VITE_E2E === '1';

/** The card's digits, without spaces or dashes. */
export const cardDigits = (cardNumber: string) => cardNumber.replace(/\D/g, '');

/** As the app: 12 digits at least before Save can be pressed. */
export const cardNumberComplete = (cardNumber: string) => cardDigits(cardNumber).length >= 12;

const brandOf = (digits: string) => (digits.startsWith('4') ? 'visa' : /^5[1-5]/.test(digits) ? 'mastercard' : 'card');

export function tokenizeCard(cardNumber: string): string {
  if (!testCardsAllowed()) throw new Error('Card payments aren’t connected yet');
  const digits = cardDigits(cardNumber);
  if (digits.length < 12) throw new Error('Card number too short');
  return `mock_${brandOf(digits)}_${digits.slice(-4)}`;
}
