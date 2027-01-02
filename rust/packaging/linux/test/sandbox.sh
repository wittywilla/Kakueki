#!/bin/sh
# The same as system.sh for Flatpak and Snap. They need a whole Ubuntu machine, not a container. Only for a machine that's thrown away afterwards: it installs things.
# sandbox.sh <flatpak|snap> <kakueki|kakueki-lite> <folder with the packages> <x64|arm64>
set -eu
kind=$1 app=$2 packages=$3 arch=$4
here=$(cd "$(dirname "$0")" && pwd) repo=$(cd "$(dirname "$0")/../../../.." && pwd)
case $app in
  kakueki) title=Kakueki data=app.kakueki.desktop id=app.kakueki.Kakueki lite='' start=Kakueki- ;;
  *) title='Kakueki Lite' data=app.kakueki.client id=app.kakueki.Lite lite=--lite start=Kakueki-Lite- ;;
esac
named() { for f in "$packages/$1/$start"[0-9]*"-linux-$arch.$kind"; do [ -f "$f" ] && { echo "$f"; return; }; done; echo "There's no $start*-linux-$arch.$kind in $packages/$1." >&2; exit 1; }
echo "== $(uname -m), $app $kind"
sudo apt-get update -qq; sudo apt-get install -y -qq xvfb xdotool dbus-user-session pulseaudio pulseaudio-utils openssl xdg-desktop-portal xdg-desktop-portal-gtk >/dev/null
# No desktop is running, so say which one's "Save" box to use.
mkdir -p "$HOME/.config/xdg-desktop-portal"; printf '[preferred]\ndefault=gtk\n' > "$HOME/.config/xdg-desktop-portal/portals.conf"
if [ "$kind" = flatpak ]; then sudo apt-get install -y -qq flatpak >/dev/null; flatpak remote-add --user --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo; fi
# A session of the kind people have. Snap won't start an app outside one.
sudo loginctl enable-linger "$(id -un)"; XDG_RUNTIME_DIR=/run/user/$(id -u); DBUS_SESSION_BUS_ADDRESS=unix:path=$XDG_RUNTIME_DIR/bus; DISPLAY=:7; export XDG_RUNTIME_DIR DBUS_SESSION_BUS_ADDRESS DISPLAY; sleep 2
pulseaudio --check || pulseaudio --start --exit-idle-time=-1; pactl load-module module-null-sink >/dev/null
Xvfb :7 -screen 0 1400x1000x24 >/dev/null 2>&1 & screen=$!; trap 'kill $screen' EXIT; sleep 2; systemctl --user import-environment DISPLAY

run=$(mktemp -d)/$app
if [ "$kind" = flatpak ]; then where=$HOME/.var/app/$id/data/$data tests=$HOME/kakueki-tests; printf '#!/bin/sh\nexec flatpak run --user %s "$@"\n' "$id" > "$run"
else where=$HOME/snap/$app/common/data/$data tests=$HOME/snap/$app/common/tests; printf '#!/bin/sh\nexec snap run %s "$@"\n' "$app" > "$run"; fi
chmod 755 "$run"
for build in release test; do
  package=$(named $build)
  if [ "$kind" = flatpak ]; then flatpak install --user -y --noninteractive "$package"; flatpak info --user --show-permissions "$id"
    # Only so that the test can look at the files. The package itself asks for no folders.
    if [ $build = test ]; then flatpak override --user "--filesystem=$tests:create" "$id"; fi
  else
    sudo snap install --dangerous "$package"
    # The store connects these by itself. A package from a file needs it done by hand, and so does the microphone, from anywhere.
    for plug in $(snap connections "$app" | awk '$1 ~ /^content/ && $3 == "-" { print $2 }'); do sudo snap connect "$plug" "${plug#*:}" || true; done
    sudo snap connect "$app:audio-record"; snap connections "$app"
  fi
  if [ $build = release ]; then
    # A snap can't be given the old folder without the store's approval.
    if [ "$kind" = flatpak ] && [ -z "$lite" ]; then node "$here/carried.mjs" --app "$run" --data "$where"; fi
    # shellcheck disable=SC2086
    node "$here/released.mjs" --app "$run" --data "$where" --title "$title" $lite
  else
    mkdir -p "$tests"
    if [ -z "$lite" ]; then node "$here/recorder.mjs" --app "$run" --home "$tests"; TMPDIR=$tests node "$repo/rust/test/smoke.mjs" --app "$run"; TMPDIR=$tests node "$here/lesson.mjs" --app "$run" --home "$tests"
    else TMPDIR=$tests node "$repo/rust/lite/test/window.mjs" --app "$run"; fi
    # Files have to go through the system's own "Save" box, because the sandbox can't see Downloads.
    if grep -rqs KAKUEKI_TEST_CHOOSER "$repo/rust/$([ -z "$lite" ] && echo app || echo lite)/src"; then
      # shellcheck disable=SC2086
      node "$here/chooser.mjs" --app "$run" --home "$tests" $lite
    else echo "FAILED: $title doesn't ask where to save, so a file saved from the $kind would be lost. See rust/packaging/linux/README.md."; exit 1; fi
  fi
  if [ "$kind" = flatpak ]; then
    flatpak uninstall --user -y --noninteractive "$id"; [ -d "$where" ] || { echo "FAILED: $where went with it."; exit 1; }; echo 'ok  progress is still there after removing it'
    if flatpak list --user --app | grep -i "$id"; then echo 'FAILED: it is still listed.'; exit 1; fi
  else
    sudo snap remove "$app"; if [ -d "$HOME/snap/$app/common/data" ]; then echo 'FAILED: the guide says that removing a snap takes its progress away, and it did not.'; exit 1; fi
    snap saved "$app" | tee /dev/stderr | grep -q "$app" || { echo 'FAILED: the guide says that removing a snap keeps a copy, and there is none.'; exit 1; }; echo 'ok  removing it keeps a copy that "snap restore" can bring back'
    if snap list "$app" 2>/dev/null; then echo 'FAILED: it is still listed.'; exit 1; fi
  fi
done
echo "== $app $kind: everything that was tried works"
