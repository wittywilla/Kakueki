#!/bin/sh
# Installs a package in a clean system as a person would, tries it, removes it, and looks for anything left behind. Run it as root in a container.
# system.sh <deb|rpm|arch|appimage> <kakueki|kakueki-lite> <folder with the packages> <x64|arm64>
# The folder has the real packages in release/, and the same ones with a test build in them in test/. The repository is at /kakueki, and a folder with Node in it at /node.
set -eu
kind=$1 app=$2 packages=$3 arch=$4
here=/kakueki/rust/packaging/linux/test
PATH=$PATH:/node/bin
case $app in
  kakueki) title=Kakueki data=app.kakueki.desktop beside='Kakueki Data' lite='' other=kakueki-lite ;;
  *) title='Kakueki Lite' data=app.kakueki.client beside='Kakueki Lite Data' lite=--lite other=kakueki ;;
esac
case $kind in arch) end=.pkg.tar.zst ;; appimage) end=-portable.AppImage ;; *) end=.$kind ;; esac
# named <release|test> <app>: its package
named() {
  if [ "$2" = kakueki ]; then start=Kakueki-; else start=Kakueki-Lite-; fi
  for f in "$packages/$1/$start"[0-9]*"-linux-$arch$end"; do [ -f "$f" ] && { echo "$f"; return; }; done
  echo "There's no $start*-linux-$arch$end in $packages/$1." >&2; exit 1
}
# shellcheck source=/dev/null
. /etc/os-release
echo "== $PRETTY_NAME, $(uname -m), $app $kind"

# What the tests need, and for the AppImage what any desktop already has. Parts that a package only recommends are left out, to show that what it asks for is enough.
desktop='' screen=yes
case "$ID ${ID_LIKE:-}" in
  *debian*|*ubuntu*)
    export DEBIAN_FRONTEND=noninteractive; apt-get update -qq
    if [ "$kind" = appimage ]; then
      sound=libasound2; if apt-cache show libasound2t64 >/dev/null 2>&1; then sound=libasound2t64; fi
      desktop="$sound libasound2-data libgl1 libegl1 libgles2 libgbm1 libdrm2 libfontconfig1 libfreetype6 libharfbuzz0b libfribidi0 libwayland-client0 libwayland-cursor0 libwayland-egl1 libwayland-server0 libx11-xcb1 libsm6 libice6 libp11-kit0 ca-certificates fuse3"
    fi
    add() { apt-get install -y -qq --no-install-recommends "$@" >/dev/null; }
    remove() { apt-get purge -y -qq "$1" >/dev/null; }
    # shellcheck disable=SC2086
    add xvfb xauth xdotool dbus dbus-x11 pulseaudio pulseaudio-utils procps util-linux openssl $desktop ;;
  *suse*)
    if [ "$kind" = appimage ]; then desktop="libgbm1 Mesa-libGL1 Mesa-libEGL1 libdrm2 fontconfig libfreetype6 libharfbuzz0 libfribidi0 libasound2 libwayland-client0 libwayland-cursor0 libwayland-egl1 libwayland-server0 libX11-xcb1 libSM6 libICE6 libp11-kit0 ca-certificates-mozilla fuse3"; fi
    add() { zypper --non-interactive --quiet install --no-recommends --allow-unsigned-rpm "$@" >/dev/null; }
    remove() { zypper --non-interactive --quiet remove "$1" >/dev/null; }
    zypper --non-interactive --quiet refresh
    # shellcheck disable=SC2086
    add xorg-x11-server-Xvfb xdotool dbus-1 dbus-1-daemon pipewire pipewire-pulseaudio wireplumber pulseaudio-utils procps util-linux shadow gawk findutils diffutils openssl $desktop ;;
  *fedora*|*rhel*)
    if [ "$kind" = appimage ]; then desktop="mesa-libGL mesa-libEGL mesa-libgbm libglvnd-gles libdrm fontconfig freetype harfbuzz fribidi alsa-lib libwayland-client libwayland-cursor libwayland-egl libwayland-server libX11-xcb libSM libICE p11-kit ca-certificates fuse3"; fi
    add() { dnf install -y -q --allowerasing --setopt=install_weak_deps=False "$@" >/dev/null; }
    remove() { dnf remove -y -q "$1" >/dev/null; }
    if [ "$ID" = fedora ]; then
      # shellcheck disable=SC2086
      add xorg-x11-server-Xvfb xorg-x11-xauth xdotool dbus-daemon dbus-x11 pulseaudio pulseaudio-utils procps-ng util-linux shadow-utils findutils diffutils openssl $desktop
    else
      # Version 10 of this family has no Xvfb and no xdotool, so only installing and removing are tried.
      screen=''; add dnf-plugins-core epel-release findutils diffutils; dnf config-manager --set-enabled crb
    fi ;;
  *arch*)
    if [ "$kind" = appimage ]; then desktop="mesa libglvnd fontconfig freetype2 harfbuzz fribidi alsa-lib wayland libx11 libsm libice p11-kit ca-certificates fuse3"; fi
    add() { case $1 in /*) pacman -U --noconfirm --noprogressbar "$@" >/dev/null ;; *) pacman -S --needed --noconfirm --noprogressbar "$@" >/dev/null ;; esac; }
    remove() { pacman -Rns --noconfirm "$1" >/dev/null; }
    pacman -Syu --noconfirm --noprogressbar >/dev/null
    # shellcheck disable=SC2086
    add xorg-server-xvfb xorg-xauth xdotool dbus pulseaudio libpulse procps-ng util-linux diffutils openssl $desktop ;;
  *) echo "This script doesn't know $PRETTY_NAME."; exit 1 ;;
esac

useradd -m tester; home=/home/tester
# An ordinary person's session: a bus, a screen that isn't there, and a loudspeaker that isn't there.
cat > /tmp/session.sh <<'S'
if command -v pulseaudio >/dev/null; then pulseaudio --start --exit-idle-time=-1
else pipewire >/dev/null 2>&1 & sleep 1; wireplumber >/dev/null 2>&1 & pipewire-pulse >/dev/null 2>&1 & sleep 2; fi
pactl load-module module-null-sink >/dev/null
Xvfb :7 -screen 0 1400x1000x24 >/dev/null 2>&1 &
sleep 2; DISPLAY=:7; export DISPLAY
"$@"; r=$?
kill $(jobs -p) 2>/dev/null; exit $r
S
as_person() {
  # shellcheck disable=SC2016
  setpriv --reuid tester --regid tester --init-groups env HOME="$home" USER=tester PATH="$PATH" XDG_RUNTIME_DIR="$home/run" LANG=C.UTF-8 \
    sh -c 'mkdir -p -m 700 "$XDG_RUNTIME_DIR"; cd "$HOME"; exec dbus-run-session -- sh /tmp/session.sh "$@"' sh "$@"
}
files() { find / -xdev \( -path /proc -o -path /sys -o -path /home -o -path /kakueki -o -path /packages -o -path /tmp -o -path /var/cache -o -path /var/log \) -prune -o -iname '*kakueki*' -print | sort; }

# The other app is there the whole time, to see that the two don't get in each other's way.
if [ "$kind" != appimage ]; then add "$(named release "$other")"; fi
files > /tmp/before

for build in release test; do
  package=$(named $build "$app"); unset APPIMAGE_EXTRACT_AND_RUN
  if [ "$kind" = appimage ]; then
    mkdir -p "$home/usb"; cp "$package" "$home/usb/Kakueki.AppImage"; chmod 755 "$home/usb/Kakueki.AppImage"; chown -R tester "$home/usb"; program=$home/usb/Kakueki.AppImage where="$home/usb/$beside"
    # The real one unpacks itself, as it can where there's no FUSE at all. The test one is opened the usual way.
    if [ $build = release ]; then export APPIMAGE_EXTRACT_AND_RUN=1; fi
  else
    add "$package"; program=/usr/bin/$app where=$home/.local/share/$data
    if ldd "$program" | grep 'not found'; then echo 'FAILED: some libraries are missing.'; exit 1; fi
    echo 'ok  it installs, and every library is there'
  fi
  if [ -z "$screen" ]; then echo '--  the window was not tried: this system has no virtual screen'
  elif [ $build = release ]; then
    # A portable copy only looks beside itself, and Lite never had an older version.
    if [ "$kind" != appimage ] && [ -z "$lite" ]; then as_person node $here/carried.mjs --app "$program" --data "$where"; fi
    # shellcheck disable=SC2086
    as_person node $here/released.mjs --app "$program" --data "$where" --title "$title" $lite
  elif [ -z "$lite" ]; then
    as_person node $here/recorder.mjs --app "$program" $([ "$kind" != appimage ] || echo --plain)
    as_person node /kakueki/rust/test/smoke.mjs --app "$program"; as_person node $here/lesson.mjs --app "$program"
  else as_person node /kakueki/rust/lite/test/window.mjs --app "$program"; fi
  if [ "$kind" = appimage ]; then rm "$home/usb/Kakueki.AppImage"
  else
    remove "$app"; files > /tmp/after
    if ! diff /tmp/before /tmp/after; then echo 'FAILED: removing it left something behind, or took something of the other app.'; exit 1; fi
    echo 'ok  removing it leaves nothing behind, and the other app untouched'
  fi
  if [ -n "$screen" ] && [ $build = release ]; then [ -d "$where" ] || { echo "FAILED: $where went with it."; exit 1; }; echo 'ok  progress is still there after removing it'; fi
done
echo "== $PRETTY_NAME, $app $kind: everything that was tried works"
