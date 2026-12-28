#!/bin/bash
set -eu
cd "$(dirname "$0")/watch"
if [[ ! -x node_modules/.bin/zeus ]]; then npm ci; fi
exec node install.cjs
