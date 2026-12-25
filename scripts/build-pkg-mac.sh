#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PLUGIN_ID="com.sonomadlp.resolve"
VERSION="$(node -p "require('${ROOT_DIR}/package.json').version")"
INSTALL_PARENT="/Library/Application Support/Blackmagic Design/DaVinci Resolve/Workflow Integration Plugins"
STAGE_ROOT="${ROOT_DIR}/dist/pkg-root"
PAYLOAD_DIR="${STAGE_ROOT}${INSTALL_PARENT}/${PLUGIN_ID}"
COMPONENT_PKG="${ROOT_DIR}/dist/SonomaDLP-component.pkg"
OUTPUT_PKG="${ROOT_DIR}/dist/SonomaDLP-${VERSION}-macOS.pkg"
DIST_XML="${ROOT_DIR}/dist/macos-distribution.xml"

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "macOS .pkg builds require pkgbuild and productbuild on a Mac."
  exit 1
fi

if ! command -v pkgbuild >/dev/null 2>&1 || ! command -v productbuild >/dev/null 2>&1; then
  echo "pkgbuild and productbuild are required. Install Xcode Command Line Tools."
  exit 1
fi

copy_item() {
  local name="$1"
  if [[ -e "${ROOT_DIR}/${name}" ]]; then
    cp -R "${ROOT_DIR}/${name}" "${PAYLOAD_DIR}/"
  fi
}

rm -rf "${STAGE_ROOT}"
mkdir -p "${PAYLOAD_DIR}" "${ROOT_DIR}/dist"

copy_item manifest.xml
copy_item package.json
copy_item main.js
copy_item preload.js
copy_item index.html
copy_item styles.css
copy_item renderer.js
copy_item README.md
copy_item LICENSE
copy_item lib
copy_item assets
copy_item bin
copy_item install-mac.sh

if [[ -f "${ROOT_DIR}/WorkflowIntegration.node" ]]; then
  cp "${ROOT_DIR}/WorkflowIntegration.node" "${PAYLOAD_DIR}/WorkflowIntegration.node"
fi

if [[ -d "${PAYLOAD_DIR}/bin/mac" ]]; then
  find "${PAYLOAD_DIR}/bin/mac" -type f -exec chmod +x {} \;
fi
chmod +x "${ROOT_DIR}/installer/macos/scripts/postinstall"

sed "s/1\\.0\\.0/${VERSION}/g" "${ROOT_DIR}/installer/macos/distribution.xml" > "${DIST_XML}"

pkgbuild \
  --root "${STAGE_ROOT}" \
  --scripts "${ROOT_DIR}/installer/macos/scripts" \
  --identifier com.sonomadlp.resolve.pkg \
  --version "${VERSION}" \
  --install-location / \
  "${COMPONENT_PKG}"

productbuild \
  --distribution "${DIST_XML}" \
  --package-path "${ROOT_DIR}/dist" \
  --resources "${ROOT_DIR}/installer/macos/resources" \
  "${OUTPUT_PKG}"

echo "Wrote ${OUTPUT_PKG}"
