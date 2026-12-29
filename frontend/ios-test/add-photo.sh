#!/bin/bash
# add-photo.sh FILE: puts a photo in the simulated iPhone's library, trying again when the simulator hangs.
for i in 1 2 3 4; do
  start=$SECONDS
  perl -e 'alarm shift; exec @ARGV' 100 xcrun simctl addmedia "$UDID" "$1" && { echo "photo added in $((SECONDS - start)) s"; exit 0; }
  echo "adding the photo hung, try $i: restarting the simulated iPhone"
  xcrun simctl shutdown "$UDID"; sleep 5; xcrun simctl boot "$UDID"; perl -e 'alarm shift; exec @ARGV' 240 xcrun simctl bootstatus "$UDID" -b > /dev/null; sleep 20
done
exit 1
