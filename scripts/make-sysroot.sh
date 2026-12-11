#!/bin/bash
# Copies the C/C++ runtime the workloads map (loader, libc, libm, libstdc++, ...) into DIR.
#
# CRIU re-opens every mapped library on the target board and refuses to restore when a file's
# build-ID differs ("has bad build-ID"), which happens as soon as two boards are one glibc patch
# release apart. Make DIR once, copy the same DIR to every board at the same path, and start the
# app with `gpuckpt run --sysroot DIR`: the snapshot then maps the same files everywhere, and
# the system libraries stay untouched.
#
# usage: make-sysroot.sh DIR
set -euo pipefail
DIR=${1:?usage: $0 DIR}
LIB=/usr/lib/$(gcc -dumpmachine)
mkdir -p "$DIR"
for l in "$LIB"/ld-linux-*.so.* "$LIB"/libc.so.6 "$LIB"/libm.so.6 "$LIB"/libdl.so.2 "$LIB"/libpthread.so.0 \
         "$LIB"/librt.so.1 "$LIB"/libstdc++.so.6 "$LIB"/libgcc_s.so.1; do
    cp -L "$l" "$DIR/"
done
(cd "$DIR" && sha256sum * | grep -v SHA256SUMS > SHA256SUMS)
echo "sysroot in $DIR from $(hostname): $(ls "$DIR" | grep -vc SHA256SUMS) files (libc6 $(dpkg-query -W -f='${Version}' libc6))"
