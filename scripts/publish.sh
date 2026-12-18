#!/bin/bash
# Publish helper for dsh-workspace-status-glow.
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

echo "==> Attempting npm publish..."
if npm publish --registry=https://registry.npmjs.org; then
  echo "==> Published dsh-workspace-status-glow@${VERSION} successfully."
else
  echo ""
  echo "==> npm publish failed. This usually happens when 2FA is required"
  echo "    and cannot be satisfied from the terminal (e.g. hardware key)."
  echo "    Please upload the generated tarball manually:"
  echo ""
  echo "    File: ${TGZ}"
  echo "    URL:  https://www.npmjs.com/package/dsh-workspace-status-glow"
  echo ""
  exit 1
fi
