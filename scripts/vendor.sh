#!/bin/sh
# Take the creatures from a Wobblekin checkout beside this one: scripts/vendor.sh [path]
set -e
from=${1:-../wobblekin}
rm -rf vendor/wobblekin public/creatures
mkdir -p vendor/wobblekin public
git -C "$from" archive origin/main package.json LICENSE src/lib | tar -x -C vendor/wobblekin
git -C "$from" archive origin/main public/creatures | tar -x
# what the desktop needs and Wobblekin does not have yet: how far from the pointer a creature stops, many creatures at once, and that they take turns when they are
git apply vendor/desktop.patch
git -C "$from" rev-parse origin/main > vendor/wobblekin.commit
