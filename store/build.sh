#!/usr/bin/env bash
# Crea el ZIP para las tiendas: solo los archivos de la extensión y sin "key".
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(python3 -c 'import json; print(json.load(open("manifest.json"))["version"])')
out="$(cd .. && pwd)/ragnos-devtools-$version.zip"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp -r _locales icons ./*.html ./*.js ./*.css LICENSE "$work"
python3 - "$work/manifest.json" <<'PY'
import json, sys
manifest = json.load(open("manifest.json", encoding="utf-8"))
manifest.pop("key", None)
json.dump(manifest, open(sys.argv[1], "w", encoding="utf-8"), ensure_ascii=False, indent=2)
PY
rm -f "$out"
(cd "$work" && zip -qr "$out" .)
echo "$out"
