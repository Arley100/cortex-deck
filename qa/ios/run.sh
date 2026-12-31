#!/bin/bash
set -euo pipefail
export SIM_ID=$(python3 - "$RUNNER_TEMP/devices.json" "$1" <<'PY'
import json,sys
devices=json.load(open(sys.argv[1]))['devices']
models=[d for runtime,rows in devices.items() if 'iOS-26-' in runtime for d in rows if d['name'].startswith(sys.argv[2])]
model=next((d for d in models if d['name'].startswith(('iPad Air 11','iPhone 17 Pro'))),models[0])
print(model['name'],file=sys.stderr)
print(model['udid'])
PY
)
test -n "$SIM_ID"
xcrun simctl boot "$SIM_ID"
xcrun simctl bootstatus "$SIM_ID" -b
python3 -m http.server 8176 --bind 127.0.0.1 --directory ../builds &
server=$!
trap 'kill "$server"; xcrun simctl shutdown "$SIM_ID"' EXIT
cd qa/ios
xcodebuild test -project DeckAudio.xcodeproj -scheme Mobile -destination "platform=iOS Simulator,id=$SIM_ID" -parallel-testing-enabled NO CODE_SIGNING_ALLOWED=NO | tee "$RUNNER_TEMP/test.log"
