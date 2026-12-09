#!/usr/bin/env bash
# One command: ./run-episode.sh EP01-200A-service-upgrade [--skip-record]
#   Needs: episodes/<id>/episode.yaml (approved) and avatar.mp4 (+ avatar.srt if HeyGen gave one)
#   Makes: output/<id>/EPxx_16x9.mp4, EPxx_9x16.mp4, EPxx.srt, thumbnail.jpg, qa-report.md, qa-contact-sheet.jpg
set -euo pipefail
cd "$(dirname "$0")"

ID="${1:-}"; shift || true
SKIP_RECORD=0
for a in "$@"; do [[ "$a" == "--skip-record" ]] && SKIP_RECORD=1; done
if [[ -z "$ID" ]]; then echo "Usage: ./run-episode.sh <episode-id> [--skip-record]"; ls episodes; exit 1; fi
EP="episodes/$ID"
[[ -f "$EP/episode.yaml" ]] || { echo "❌ $EP/episode.yaml not found"; exit 1; }
[[ -f "$EP/avatar.mp4"   ]] || { echo "❌ $EP/avatar.mp4 not found. Render the narration in HeyGen and drop it in $EP/"; exit 1; }
[[ -d node_modules ]] || npm install --silent
[[ -x .venv/bin/python ]] || { python3 -m venv .venv && .venv/bin/pip install -q -r requirements.txt; }

step() { echo; echo "━━ $1"; }
step "1/4  Timing: matching the script to Kevin's voice"
npm run -s timing -- "$ID"

if [[ $SKIP_RECORD -eq 1 && -f "$EP/screen.mp4" ]]; then
  step "2/4  Screen recording: skipped (using existing screen.mp4)"
else
  step "2/4  Screen recording: driving BidPak in time with the narration"
  npm run -s record -- "$ID"
fi

step "3/4  Compositing: landscape + vertical"
npm run -s compose -- "$ID"

step "4/4  QA report"
npm run -s qa -- "$ID" || true

echo; echo "✅ Done. Files are in output/$ID/:"; ls -1 "output/$ID"
echo; sed -n '1,12p' "output/$ID/qa-report.md"
