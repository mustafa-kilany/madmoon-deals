#!/bin/bash
# add-photo.sh FILE: puts a photo in the simulated iPhone's library, trying again when the simulator hangs.
for i in 1 2 3; do
  start=$SECONDS
  perl -e 'alarm shift; exec @ARGV' 100 xcrun simctl addmedia "$UDID" "$1" && { echo "photo added in $((SECONDS - start)) s"; exit 0; }
  echo "adding the photo hung, try $i"; sleep 5
done
exit 1
