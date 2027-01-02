#!/bin/bash
# What the linux-packages workflow does, on one Linux computer with rootless Podman. It installs nothing on the computer, and everything it keeps is in one folder.
# local.sh <folder> build                               both programs and their test builds, on Ubuntu 22.04. Each build gets a new folder of its own in out/
# local.sh <folder> pack <deb|appimage|rpm|arch|flatpak|snap>   packs the newest build
# local.sh <folder> try <deb|appimage|rpm|arch|flatpak> <image> [kakueki|kakueki-lite]
# For a Flatpak, the image has to be Ubuntu or Debian. A Snap can be packed here, but trying one needs a real machine, so that's only in the workflow.
# It needs Node's own download for Linux in NODE_DIR, because a system's Node may not run in the containers.
set -euo pipefail
keep=$(mkdir -p "$1" && cd "$1" && pwd) what=$2; shift 2
repo=$(cd "$(dirname "$0")/../../../.." && pwd); node=$(cd "${NODE_DIR:?}" && pwd)
case $(uname -m) in aarch64) arch=arm64 ;; *) arch=x64 ;; esac
mkdir -p "$keep"/{images,run,share,config,cargo,rustup,target,out}
if [ "$what" = build ]; then out=$keep/out/$(date +%Y%m%d-%H%M%S); mkdir "$out"; else out=$keep/out/$(cat "$keep/out/newest"); fi
# Its own images, settings and sign-ins, so that the person's are never touched.
pod() { XDG_DATA_HOME=$keep/share XDG_CONFIG_HOME=$keep/config podman --root "$keep/images" --runroot "$keep/run" "$@"; }
# in_box <image> [options] -- <command>. Podman throws every container away at the end.
in_box() {
  local image=$1 more=(); shift; while [ "$1" != -- ]; do more+=("$1"); shift; done; shift
  pod run --rm --init --privileged --security-opt label=disable --shm-size=1g --pids-limit=-1 -v "$repo:/kakueki" -v "$node:/node:ro" -v "$out:/out" \
    -e "ARCH=$arch" -e "KAKUEKI_ARCH=$arch" -e "SOURCE_DATE_EPOCH=${SOURCE_DATE_EPOCH:-$(date +%s)}" -e APPS='kakueki kakueki-lite' "${more[@]}" "$image" "$@"
}
# ready <name> <image> <command>: an image with the building tools already in it.
ready() { pod image exists "localhost/$1" || printf 'FROM %s\nRUN %s\n' "$2" "$3" | pod build -q -t "localhost/$1" - ; }
# shellcheck disable=SC2016
each='set -eu; PATH=$PATH:/node/bin; cd /kakueki; for build in release test; do for app in $APPS; do tree=/out/trees/$build/$app to=/out/packages/$build; unset KAKUEKI_TEST_PACKAGE; if [ $build = test ]; then export KAKUEKI_TEST_PACKAGE=1; fi;'

case $what in
  build)
    ready kakueki-build docker.io/library/ubuntu:22.04 'apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ca-certificates curl git build-essential pkg-config file xz-utils libwebkit2gtk-4.1-dev libxdo-dev librsvg2-dev libssl-dev patchelf squashfs-tools libglib2.0-bin libglib2.0-dev librsvg2-common glib-networking ibus-gtk3 fcitx5-frontend-gtk3 gstreamer1.0-plugins-base gstreamer1.0-plugins-good gstreamer1.0-plugins-bad gstreamer1.0-pulseaudio gstreamer1.0-alsa'
    # shellcheck disable=SC2016
    in_box localhost/kakueki-build -v "$keep/cargo:/cargo" -v "$keep/rustup:/rustup" -v "$keep/target:/target" -e CARGO_HOME=/cargo -e RUSTUP_HOME=/rustup -e "CARGO_BUILD_JOBS=${CARGO_BUILD_JOBS:-12}" -- bash -euc '
      PATH=$PATH:/cargo/bin:/node/bin; cd /kakueki/rust
      [ -x /cargo/bin/cargo ] || curl --proto "=https" --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal --default-toolchain 1.95.0 --no-modify-path
      node tools/course.mjs
      for app in $APPS; do
        cargo build --locked --release -p "$app" --features tauri/custom-protocol --target-dir /target
        cargo build --locked --release -p "$app" --features drive,tauri/custom-protocol --target-dir /target/drive
      done
      cd ..
      for app in $APPS; do
        node rust/packaging/linux/tree.mjs --app "$app" --program "/target/release/$app" --out "/out/trees/release/$app"
        node rust/packaging/linux/tree.mjs --app "$app" --program "/target/drive/release/$app" --out "/out/trees/test/$app"
      done'
    basename "$out" > "$keep/out/newest" ;;
  pack)
    # shellcheck disable=SC2016
    case $1 in
      deb) in_box localhost/kakueki-build -- bash -c "$each"' node rust/packaging/linux/pack.mjs --kind deb --app $app --arch $ARCH --tree $tree --out $to; done; done' ;;
      appimage) in_box localhost/kakueki-build -- bash -c "$each"' node rust/packaging/linux/appimage.mjs --app $app --arch $ARCH --tree $tree --out $to; done; done' ;;
      rpm) ready kakueki-rpm docker.io/library/fedora:44 'dnf install -y -q rpm-build'
        in_box localhost/kakueki-rpm -- bash -c "$each"' node rust/packaging/linux/pack.mjs --kind rpm --app $app --arch $ARCH --tree $tree --out $to; done; done' ;;
      arch) ready kakueki-arch docker.io/archlinux/archlinux:base-devel 'useradd -m builder'
        in_box localhost/kakueki-arch -- bash -c "$each"' mkdir -p -m 777 /tmp/$build; setpriv --reuid builder --regid builder --init-groups env HOME=/home/builder "PATH=$PATH" node rust/packaging/linux/pack.mjs --kind arch --app $app --arch $ARCH --tree $tree --out /tmp/$build; done; mkdir -p $to; cp /tmp/$build/* $to/; done' ;;
      flatpak) in_box ghcr.io/flathub-infra/flatpak-github-actions:gnome-51 -- bash -c "$each"' node rust/packaging/linux/pack.mjs --kind flatpak --app $app --arch $ARCH --tree $tree --out $to; done; done' ;;
      snap)
        # Snapcraft is a Snap itself, so this needs a container that starts up like a computer, with snapd inside it.
        # In a container it expects GNOME's parts to be there already.
        ready kakueki-snap docker.io/library/ubuntu:26.04 'apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y systemd systemd-sysv dbus snapd squashfuse fuse3 sudo ca-certificates curl'
        box=$(pod run -d --rm --systemd=always --privileged --security-opt label=disable --device /dev/fuse --pids-limit=-1 -v "$repo:/kakueki" -v "$node:/node:ro" -v "$out:/out" -e "ARCH=$arch" -e "SOURCE_DATE_EPOCH=${SOURCE_DATE_EPOCH:-$(date +%s)}" -e APPS='kakueki kakueki-lite' localhost/kakueki-snap /sbin/init); worked=0
        pod exec "$box" bash -c 'for _ in $(seq 60); do systemctl is-active -q snapd.socket && break; sleep 1; done; snap wait system seed.loaded && snap install snapcraft --classic && snap install gnome-core26-sdk && snap install gtk-common-themes && snap install gnome-core26 && snap install mesa-2604 && snap list' && pod exec "$box" bash -c "PATH=\$PATH:/snap/bin; $each"' node rust/packaging/linux/pack.mjs --kind snap --app $app --arch $ARCH --tree $tree --out $to; done; done
          # Trying it needs a real machine, but the shared snap can be asked now if it has every library.
          shared=$(find /snap/core26/current/ /snap/gnome-core26/current/ /snap/mesa-2604/current/ -type d -path "*/*-linux-gnu*" | tr "\n" :)
          for app in $APPS; do mkdir -p /tmp/look; unsquashfs -q -d /tmp/look/$app $(ls /out/packages/release/*.snap | if [ $app = kakueki ]; then grep -v Lite; else grep Lite; fi) >/dev/null; for f in /tmp/look/$app/usr/bin/$app $(find /tmp/look/$app -name "*.so*" -type f); do if LD_LIBRARY_PATH=$shared ldd $f | grep "not found"; then echo "FAILED: $f lacks a library"; exit 1; fi; done; echo "ok  every library $app needs is in the snap or in the shared ones"; done' || worked=$?
        [ "$worked" = 0 ] || pod exec "$box" bash -c 'systemctl --failed --no-pager; journalctl -u snapd --no-pager | tail -25' || true
        pod stop -t 5 "$box" >/dev/null; exit "$worked" ;;
      *) echo "$1 can't be packed here."; exit 2 ;;
    esac ;;
  try)
    kind=$1 image=$2
    if [ "$kind" = flatpak ]; then
      # A Flatpak wants a person's whole session, so this container starts up like a computer.
      name=kakueki-whole-$(basename "$image" | tr -c 'a-z0-9.\n' -)
      ready "$name" "$image" 'apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y systemd systemd-sysv dbus-user-session libpam-systemd sudo ca-certificates && useradd -m -s /bin/bash tester && echo "tester ALL=(ALL) NOPASSWD: ALL" > /etc/sudoers.d/tester'
      for app in ${3:-kakueki kakueki-lite}; do
        box=$(pod run -d --rm --systemd=always --privileged --security-opt label=disable --shm-size=1g --pids-limit=-1 -v "$repo:/kakueki" -v "$node:/node:ro" -v "$out/packages:/packages:ro" "localhost/$name" /sbin/init)
        for _ in $(seq 60); do pod exec "$box" systemctl is-active -q multi-user.target && break; sleep 1; done; worked=0
        pod exec -u tester -w /home/tester -e HOME=/home/tester -e USER=tester -e DEBIAN_FRONTEND=noninteractive "$box" sh -c 'PATH=$PATH:/node/bin exec sh /kakueki/rust/packaging/linux/test/sandbox.sh "$@"' sh flatpak "$app" /packages "$arch" || worked=$?
        pod stop -t 5 "$box" >/dev/null; [ "$worked" = 0 ] || exit "$worked"
      done; exit 0
    fi
    for app in ${3:-kakueki kakueki-lite}; do in_box "$image" -v "$out/packages:/packages:ro" -- sh /kakueki/rust/packaging/linux/test/system.sh "$kind" "$app" /packages "$arch"; done ;;
  *) echo "Say build, pack or try."; exit 2 ;;
esac
