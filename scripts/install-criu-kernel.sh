#!/bin/bash
# Installs the CRIU-enabled kernel built by build.sh NEXT TO the stock kernel.
# Run as root on the Jetson after ~/criu-kernel/build.sh has finished.
#
# Writes only new files:
#   /boot/Image.criu, /boot/initrd.criu, /lib/modules/5.15.148-criu-tegra/
# and adds one boot entry to /boot/extlinux/extlinux.conf (backup kept as
# extlinux.conf.stock). The stock kernel, initrd and modules are not touched.
#
# usage: install-criu-kernel.sh [--default]   (--default boots the new kernel by default)
set -euo pipefail
SRC=/home/vision/criu-kernel/Linux_for_Tegra/source
K=$SRC/kernel/kernel-jammy-src
LV=-criu-tegra
REL=$(cat "$K/include/config/kernel.release")
[ "$REL" = "5.15.148-criu-tegra" ] || { echo "unexpected kernel release '$REL'"; exit 1; }
[ "$(uname -r)" != "$REL" ] || { echo "already running $REL"; }

echo "== 1. modules -> /lib/modules/$REL"
make -s -C "$K" ARCH=arm64 LOCALVERSION=$LV INSTALL_MOD_STRIP=1 modules_install
(cd "$SRC" && make -s KERNEL_HEADERS="$K" version=$LV INSTALL_MOD_STRIP=1 modules_install)
depmod "$REL"
echo "   $(find /lib/modules/$REL -name '*.ko' | wc -l) modules installed"

echo "== 2. kernel image -> /boot/Image.criu"
cp "$K/arch/arm64/boot/Image" /boot/Image.criu

echo "== 3. initrd -> /boot/initrd.criu (NVIDIA's initrd with its modules swapped for the new build)"
T=$(mktemp -d)
(cd "$T" && zcat /boot/initrd | cpio -idm --quiet)
mv "$T/usr/lib/modules/5.15.148-tegra" "$T/usr/lib/modules/$REL"
while read -r ko; do
    rel=${ko#$T/usr/lib/modules/$REL/}
    name=$(basename "$ko")
    new=/lib/modules/$REL/$rel
    [ -f "$new" ] || new=$(find "/lib/modules/$REL" -name "$name" | head -1)
    [ -n "$new" ] && [ -f "$new" ] || { echo "   MISSING new build of $name"; exit 1; }
    cp "$new" "$ko"
    echo "   $name"
done < <(find "$T/usr/lib/modules/$REL" -name '*.ko')
depmod -b "$T/usr" "$REL"
(cd "$T" && find . | cpio -o -H newc --quiet | gzip -9 > /boot/initrd.criu)
rm -rf "$T"

echo "== 4. boot menu entry"
CONF=/boot/extlinux/extlinux.conf
[ -f $CONF.stock ] || cp $CONF $CONF.stock
if ! grep -q "^LABEL criu" $CONF; then
    APPEND=$(grep -m1 -E '^\s*APPEND' $CONF.stock)
    python3 - "$CONF" "$APPEND" <<'EOF'
import sys
conf, append = sys.argv[1], sys.argv[2]
text = open(conf).read()
entry = ("\nLABEL criu\n      MENU LABEL CRIU-enabled kernel (5.15.148-criu-tegra)\n"
         "      LINUX /boot/Image.criu\n      INITRD /boot/initrd.criu\n" + append + "\n")
# put the new entry right after the primary entry
marker = text.index("LABEL primary")
end = text.find("\n\n", marker)
text = text[:end] + "\n" + entry + text[end:]
open(conf, "w").write(text)
EOF
fi
if [ "${1:-}" = "--default" ]; then
    sed -i 's/^DEFAULT .*/DEFAULT criu/' $CONF
fi
grep -E "^(DEFAULT|LABEL)" $CONF
echo "done. Stock entry 'primary' is still in the boot menu."
