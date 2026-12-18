#!/bin/bash
# Publish helper for dsh-workspace-status-glow.
# Usage:
#   ./scripts/publish.sh                         # use current npm auth
#   NPM_TOKEN=<token> ./scripts/publish.sh       # use a granular/classic token
#
# If your npm account requires 2FA (e.g. hardware key), the automatic publish
# will fail; the script then tells you how to upload the tarball manually.

set -euo pipefail

cd "$(dirname "$0")/.."

VERSION=$(node -p "require('./package.json').version")

echo "==> Running tests..."
node --test test/*.test.mjs

echo "==> Running syntax checks..."
node --check client.js
node --check index.js

echo "==> Cleaning old tarballs..."
rm -f dsh-workspace-status-glow-*.tgz

echo "==> Packing..."
npm pack --registry=https://registry.npmjs.org

TGZ="dsh-workspace-status-glow-${VERSION}.tgz"

# If NPM_TOKEN is provided, write it to a temporary project .npmrc for this publish.
if [[ -n "${NPM_TOKEN:-}" ]]; then
  echo "==> Using NPM_TOKEN from environment..."
  cat > .npmrc <<EOF
//registry.npmjs.org/:_authToken=\${NPM_TOKEN}
EOF
fi

LOG="/tmp/dsh-workspace-status-glow-publish.log"
echo "==> Attempting npm publish..."
if npm publish --registry=https://registry.npmjs.org >"${LOG}" 2>&1; then
  echo "==> Published dsh-workspace-status-glow@${VERSION} successfully."
  rm -f .npmrc
else
  echo ""
  if grep -q "ENEEDAUTH" "${LOG}"; then
    echo "==> npm publish failed: you are not logged in to https://registry.npmjs.org/"
    echo "    Options:"
    echo "      1. Run 'npm login --registry=https://registry.npmjs.org' (may not work with hardware keys)"
    echo "      2. Run with an access token: NPM_TOKEN=<your-token> ./scripts/publish.sh"
    echo "      3. Upload the tarball manually via the npm web UI (best for hardware-key 2FA):"
  else
    echo "==> npm publish failed. This usually happens when 2FA is required"
    echo "    and cannot be satisfied from the terminal (e.g. hardware key)."
    echo "    Please upload the generated tarball manually:"
  fi

  echo ""
  echo "      File: ${TGZ}"
  echo "      URL:  https://www.npmjs.com/package/dsh-workspace-status-glow"
  echo ""
  echo "    Full log: ${LOG}"
  rm -f .npmrc
  exit 1
fi
