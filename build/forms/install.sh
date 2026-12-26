#!/bin/sh
# Puts {NAME} in your own folder (~/.local), so it needs no password. To take it away again: ./install.sh remove
set -eu
here=$(cd "$(dirname "$0")" && pwd)
to=${XDG_DATA_HOME:-$HOME/.local/share}
bin=$HOME/.local/bin
if [ "${1:-}" = remove ]; then
  rm -rf "${to:?}/{SHORT}"
  rm -f "${bin:?}/{SHORT}" "${to:?}/applications/{SHORT}.desktop" "${to:?}/icons/hicolor/128x128/apps/{SHORT}.png"
  echo "{NAME} is gone. Your save is still in $to/{ID}."
  exit 0
fi
mkdir -p "$bin" "$to/applications" "$to/icons/hicolor/128x128/apps" "$to/{SHORT}"
cp -R "$here/share/{SHORT}/." "$to/{SHORT}/"
cp "$here/bin/{SHORT}" "$bin/{SHORT}"
cp "$here/share/icons/hicolor/128x128/apps/{SHORT}.png" "$to/icons/hicolor/128x128/apps/"
sed "s|^Exec=.*|Exec=\"$bin/{SHORT}\" --game \"$to/{SHORT}/game.bin\"|" "$here/share/applications/{SHORT}.desktop" > "$to/applications/{SHORT}.desktop"
echo "Done. {NAME} is in your list of apps."
