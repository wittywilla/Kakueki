#!/bin/sh
# Installs the .deb on a clean Linux, over the released Electron version, with only what the package asks for. Then it tries the window with sound going through the real sound system.
# Run it as root in a container: clean-linux.sh <new .deb> <old .deb> <test build> <node>. Nothing can be heard: the loudspeaker and the microphone are both pretend ones.
set -eu
new=$1 old=$2 drive=$3 node=$4 here=$(dirname "$0"); export DEBIAN_FRONTEND=noninteractive
apt-get update -q >/dev/null; apt-get install -qy "$old" >/dev/null 2>&1; test -x /opt/Kakueki/kakueki; echo "ok  the released version is installed"
apt-get install -qy "$new" >/tmp/apt.log 2>&1 || { cat /tmp/apt.log; exit 1; }
test ! -e /opt/Kakueki/kakueki; test -x /usr/bin/kakueki; test ! -L /usr/bin/kakueki; test "$(dpkg-query -W -f '${Status}' kakueki)" = 'install ok installed'; echo "ok  the new one takes its place"
# Only for the test itself, after the app's own needs are in.
apt-get install -qy --no-install-recommends xvfb dbus-x11 xdotool pulseaudio pulseaudio-utils >/dev/null 2>&1
CI=1 xvfb-run -a dbus-run-session -- "$node" "$here/packaged.mjs" --app /usr/bin/kakueki --old
pulseaudio --start --exit-idle-time=-1 2>/dev/null || pulseaudio -D --exit-idle-time=-1; pactl load-module module-null-sink sink_name=speaker >/dev/null; pactl load-module module-null-sink sink_name=room >/dev/null
pactl load-module module-remap-source master=room.monitor source_name=mic source_properties=device.description=Mic >/dev/null; pactl set-default-sink speaker; pactl set-default-source mic
"$node" -e 'const R=48000,n=R*2,b=Buffer.alloc(44+n*2);b.write("RIFF");b.writeUInt32LE(36+n*2,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(R,24);b.writeUInt32LE(R*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write("data",36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(9000*Math.sin(i/R*2*Math.PI*440),44+i*2);fs.writeFileSync("/tmp/tone.wav",b)'
(while :; do paplay --device=room /tmp/tone.wav || sleep 1; done) & talk=$!; trap 'kill $talk' EXIT
cp "$drive" /usr/bin/kakueki; KAKUEKI_TEST_REAL_MIC=1 xvfb-run -a dbus-run-session -- "$node" "$here/smoke.mjs" --app /usr/bin/kakueki
