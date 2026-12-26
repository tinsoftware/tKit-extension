#!/usr/bin/env bash
# Ghi tệp khai báo chương trình nhận giả net.tinsoftware.tnk cho Chromium / Chrome (Linux, chỉ người dùng hiện tại).
# Register the fake native host net.tinsoftware.tnk for Chromium / Chrome (Linux, current user only).
#   bash test/install-fake-host.sh [thư-mục-hồ-sơ-thêm / extra profile dir …]      gỡ / remove: --uninstall
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOST="$DIR/fake-host.py"
NAME="net.tinsoftware.tnk"
DEV_ID="nijjajgpikhdjfnophlofihfamkgcmfd"
chmod +x "$HOST"
TARGETS=(
  "$HOME/.config/chromium/NativeMessagingHosts"
  "$HOME/.config/google-chrome/NativeMessagingHosts"
  "$HOME/.config/google-chrome-for-testing/NativeMessagingHosts"
)
UNINSTALL=0
for a in "$@"; do
  if [[ "$a" == "--uninstall" ]]; then UNINSTALL=1; else TARGETS+=("$a/NativeMessagingHosts"); fi
done
for d in "${TARGETS[@]}"; do
  if [[ $UNINSTALL == 1 ]]; then rm -f "$d/$NAME.json"; echo "– $d/$NAME.json"; continue; fi
  mkdir -p "$d"
  cat > "$d/$NAME.json" <<JSON
{
  "name": "$NAME",
  "description": "tNetKit (fake host for tKit extension tests)",
  "path": "$HOST",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://$DEV_ID/"]
}
JSON
  echo "✓ $d/$NAME.json"
done
