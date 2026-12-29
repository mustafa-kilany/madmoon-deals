#!/bin/bash
# The real photo reader against photos in the iPhone's own format. One line per paper: PASS or FAIL.
cd "$(dirname "$0")/../.." || exit 1
export NODE_ENV=development PORT=4000 RATE_LIMIT_MULTIPLIER=50 ADMIN_2FA=off PAYMENT_MODE=fake SANAD_MODE=fake GEOCODER=fake PUSH_MODE=off MAIL_MODE=console DEV_EMAIL_CODE=123456 LOG_LEVEL=info
(cd backend && npx prisma migrate deploy && npx tsx scripts/empty-db.ts && npx tsx scripts/seed.ts) > seed.log 2>&1 || { tail -20 seed.log; exit 1; }
(cd backend && nohup npx tsx src/server.ts > ../server.log 2>&1 &)
for i in $(seq 1 60); do curl -fs http://localhost:4000/v1/health > /dev/null && break; sleep 1; done
bad=0
paper() { # name, photo, format, brand search, brand, model search, model, expected
  local file="$RUNNER_TEMP/$1.$3"
  if [ "$3" = heic ]; then sips -s format heic "$2" --out "$file" > /dev/null; else cp "$2" "$file"; fi
  # A new date, so it is the newest photo on the phone.
  touch "$file"; bash frontend/ios-test/add-photo.sh "$file" || { echo "FAIL  $1 (the simulator did not take the photo)"; bad=1; return; }; sleep 2
  if maestro --device "$UDID" test -e NAME="$1" -e FIND_BRAND="$4" -e BRAND="$5" -e FIND="$6" -e MODEL="$7" -e EXPECT="$8" frontend/ios-test/proof.yaml > "proof-$1.log" 2>&1; then echo "PASS  $1"; else echo "FAIL  $1"; grep -E "FAILED|Assertion|Error" "proof-$1.log" | head -5; bad=1; fi
}
P=frontend/ios-test
paper iphone-14-pro-max "$P/iphone-14-pro-max.jpg" heic app Apple "14 pro max" "iPhone 14 Pro Max" "Certificate accepted"
paper galaxy-s25-plus-ar "$P/galaxy-s25-plus-ar.jpg" heic sams Samsung "s25+" "Galaxy S25\\+" "Certificate accepted"
paper galaxy-a06-ar "$P/galaxy-a06-ar.jpg" jpg sams Samsung "a06" "Galaxy A06" "Certificate accepted"
paper wrong-model "$P/iphone-14.jpg" heic app Apple "15 pro" "iPhone 15 Pro" ".*The brand or model on it doesn.t match this listing.*"
grep test-certificates server.log | grep -o '"statusCode":[0-9]*\|"status":[0-9]*\|"responseTime":[0-9]*' | paste - - 
exit $bad
