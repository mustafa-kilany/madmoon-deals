// Development data: the demo accounts of the contract server (the app's tests
// and Maestro flows sign in with them) and the app's mock catalog
// (scripts/seed-listings.ts). Safe to run again.
//
//   npm run db:seed

import { prisma } from '../src/db';
import { env } from '../src/env';
import { hashPassword } from '../src/modules/auth/password';
import { acceptedTerms } from './seed-terms';

if (env.NODE_ENV === 'production') {
  console.error('Refusing to add demo accounts in production.');
  process.exit(1);
}

const demo = [
  { name: 'Ahmad', email: 'ahmad@madmoondeals.com', cardBrand: 'visa', cardLast4: '4242', cardToken: 'fakecard_visa_4242' },
  { name: 'Madmoon Deals Courier', email: 'courier@madmoondeals.com', verified: true, role: 'courier' as const },
  // The dashboard (admin/): the first log-in shows a QR code for an authenticator app.
  { name: 'Madmoon Deals Admin', email: 'admin@madmoondeals.com', verified: true, role: 'admin' as const, adminRole: 'owner' as const },
];

async function main() {
  const passwordHash = await hashPassword('madmoon1234');
  for (const account of demo) {
    await prisma.user.upsert({
      where: { email: account.email },
      // Demo accounts come back as described here (role, type, saved card) but keep their password.
      // They have accepted the current terms, so the new-terms prompt doesn't stop a demo log-in.
      update: { ...account, ...acceptedTerms() },
      create: { ...account, ...acceptedTerms(), passwordHash, method: 'email' },
    });
    console.log(`${account.email} / madmoon1234`);
  }
  // Loaded only now, after the production check (it builds the mock catalog on import).
  const { seedListings } = await import('./seed-listings');
  await seedListings();
}

main()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
