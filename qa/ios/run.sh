#!/bin/bash
set -euo pipefail
export HOMEBREW_NO_AUTO_UPDATE=1
command -v xcodegen || brew install xcodegen
mkdir -p ../builds
npm ci --no-audit --no-fund
for build in original merged; do
  case "$build" in
    original) ref=374e23919dd9df8547be7e77e2a9e061e9c4b3f7 ;;
    merged) ref=2f0875529cf162448b5b0be351683eb21f383dc3 ;;
    fixed) ref=HEAD ;;
  esac
  git restore --source="$ref" --worktree src index.html vite.config.ts
  npm exec -- vite build --base "/$build/" --outDir "../builds/$build"
  cp qa/ios/probe.js "../builds/$build/"
  sed -i '' 's|<head>|<head><script src="./probe.js"></script>|' "../builds/$build/index.html"
done
python3 -m http.server 8176 --bind 127.0.0.1 --directory ../builds &
server=$!
trap 'kill "$server"' EXIT
cd qa/ios
xcodegen generate
xcrun simctl list devices available -j > "$RUNNER_TEMP/devices.json"
device=$(python3 - "$RUNNER_TEMP/devices.json" "$MODEL" <<'PY'
import json,sys
devices=json.load(open(sys.argv[1]))['devices']
print(next(d['udid'] for runtime,rows in devices.items() if 'iOS-18-' in runtime for d in rows if d['name']==sys.argv[2]))
PY
)
echo "Testing $MODEL ($device)"
xcrun simctl boot "$device"
xcrun simctl bootstatus "$device" -b
xcodebuild test -project DeckAudio.xcodeproj -scheme Mobile -destination "platform=iOS Simulator,id=$device" -parallel-testing-enabled NO CODE_SIGNING_ALLOWED=NO | tee "$RUNNER_TEMP/test.log"
