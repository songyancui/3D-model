#!/bin/bash
# Run from a working copy of the A10 project with Node dependencies installed.
set -euo pipefail
cd "$(dirname "$0")/.."
PYTHON="${PYTHON:-python3}"
node engine/build.mjs
"$PYTHON" -B engine/finish.py raw.glb model.glb --samples 64
node engine/audit.mjs
"$PYTHON" -B engine/profile.py
node engine/pack.mjs
FULL=1 "$PYTHON" -B engine/sweep.py
"$PYTHON" -B engine/collision.py
"$PYTHON" - <<'PY'
import json
s=json.load(open('sweep.json'))
c=json.load(open('contacts.json'))
assert len(s['steps'])==372 and not any(u['contacts'] for u in s['steps']) and not c['contacts']
PY
"$PYTHON" -B engine/studio.py --view hero --width 1856 --samples 30 --render
"$PYTHON" -B engine/verify_scene.py
mkdir -p views
for item in console:0:1344:22:console cockpit:0:1456:22:cockpit switch:0:1152:18:switch seat:0:1200:18:seat driver:84:1232:16:driver seatback:84:1232:16:seatback row2:0:1328:20:row2 rear:84:1456:17:open rear:0:1380:14:rear ortho:0:1440:14:side top:84:1296:14:top handle:0:1152:24:handle cards:0:1380:16:cards boot:84:1152:14:boot optic:0:1120:18:optic tail:0:1120:18:tail rim:0:1120:16:rim threequarter:0:1360:14:threequarter aft:0:1360:14:aft; do
  IFS=: read -r view frame width samples name <<<"$item"
  "$PYTHON" -B engine/studio.py --render --no-save --view "$view" --frame "$frame" --width "$width" --samples "$samples" --image "views/$name.png"
done
