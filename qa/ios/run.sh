#!/bin/bash
set -euo pipefail
python3 -m http.server 8176 --bind 127.0.0.1 --directory ../builds &
server=$!
trap 'kill "$server"' EXIT
cd qa/ios
xcodebuild test -project DeckAudio.xcodeproj -scheme Mobile -destination "platform=iOS Simulator,id=$SIM_ID" -parallel-testing-enabled NO CODE_SIGNING_ALLOWED=NO | tee "$RUNNER_TEMP/test.log"
