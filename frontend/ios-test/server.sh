#!/bin/bash
# server.sh: a fresh, seeded test server on port 4000 of this machine.
cd "$(dirname "$0")/../.." || exit 1
export NODE_ENV=development PORT=4000 RATE_LIMIT_MULTIPLIER=50 ADMIN_2FA=off PAYMENT_MODE=fake SANAD_MODE=fake GEOCODER=fake OCR_MODE=fake PUSH_MODE=off MAIL_MODE=console DEV_EMAIL_CODE=123456 LOG_LEVEL=info
(cd backend && npx prisma migrate deploy && npx tsx scripts/empty-db.ts && npx tsx scripts/seed.ts) > seed.log 2>&1 || { tail -20 seed.log; exit 1; }
(cd backend && nohup npx tsx src/server.ts > ../server.log 2>&1 &)
for i in $(seq 1 60); do curl -fs http://localhost:4000/v1/health > /dev/null && exit 0; sleep 1; done
echo "the test server did not start"; exit 1
