#!/bin/bash
# language.sh with|without: films the change of language, in dark and light mode, and counts the empty frames.
# "with" the cover (SceneDelegate.swift) there must be none; "without" it the film must show some, or it proves nothing.
cd "$(dirname "$0")/../.." || exit 1
(HOMEBREW_NO_AUTO_UPDATE=1 brew install ffmpeg > ffmpeg.log 2>&1) & F=$!
bash frontend/ios-test/server.sh || exit 1
wait $F; command -v ffmpeg > /dev/null || { tail -20 ffmpeg.log; exit 1; }
steps() { maestro --device "$UDID" test "frontend/ios-test/$1.yaml" > "$2.log" 2>&1 || { echo "FAIL  $2: the steps stopped"; grep -E "FAILED|Assertion|Error" "$2.log" | head -5; return 1; }; }
total=0; bad=0
film() { # name, steps
  xcrun simctl io "$UDID" recordVideo --codec h264 --force "$1.mov" > "rec-$1.log" 2>&1 & local R=$!
  sleep 3; steps "$2" "$1" || bad=1; sleep 3; kill -INT $R; wait $R
  ffmpeg -v error -y -i "$1.mov" -vf "fps=30,scale=90:194,format=gray" -f rawvideo "$1.gray" && node frontend/ios-test/frames.cjs "$1" 90 194 || { bad=1; return; }
  [ -e lost-tap.png ] && { echo "      $1: the first tap was lost"; mv lost-tap.png "lost-tap-$1.png"; }
  . "./$1.found"; total=$((total + EMPTY))
  ffmpeg -v error -y -ss "$FROM" -t 3 -i "$1.mov" -vf "fps=10,scale=170:-1,tile=10x3" -frames:v 1 "film-$1.png"
}
steps language-start start || steps language-start start || exit 1
for look in dark light; do
  xcrun simctl ui "$UDID" appearance $look; sleep 3
  film "to-english-$look" language-en; film "to-arabic-$look" language-ar
done
echo "$1 the cover: $total empty frames in all"
if [ "$1" = with ]; then [ $total = 0 ] || bad=1; else [ $total -gt 0 ] || { echo "the film never saw the problem"; bad=1; }; fi
exit $bad
