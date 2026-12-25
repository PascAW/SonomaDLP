#!/usr/bin/env bash
set -euo pipefail

PLUGIN_ID="com.sonomadlp.resolve"
PLUGIN_NAME="SonomaDLP"
ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
SYSTEM_DIR="/Library/Application Support/Blackmagic Design/DaVinci Resolve/Workflow Integration Plugins"
USER_DIR="${HOME}/Library/Application Support/Blackmagic Design/DaVinci Resolve/Workflow Integration Plugins"
TARGET_ROOT="${SYSTEM_DIR}"

if [[ "${1:-}" == "--user" ]]; then
  TARGET_ROOT="${USER_DIR}"
fi

if [[ ! -w "$(dirname "${TARGET_ROOT}")" && ! -d "${TARGET_ROOT}" ]]; then
  if mkdir -p "${TARGET_ROOT}" 2>/dev/null; then
    :
  else
    echo "Need permission to install into:"
    echo "  ${SYSTEM_DIR}"
    echo "Re-run with sudo, or use --user for a user-level copy:"
    echo "  sudo \"$0\""
    echo "  \"$0\" --user"
    exit 1
  fi
fi

mkdir -p "${TARGET_ROOT}"
DEST="${TARGET_ROOT}/${PLUGIN_ID}"
rm -rf "${DEST}"
mkdir -p "${DEST}"

copy_item() {
  local name="$1"
  if [[ -e "${ROOT_DIR}/${name}" ]]; then
    cp -R "${ROOT_DIR}/${name}" "${DEST}/"
  fi
}

copy_item manifest.xml
copy_item package.json
copy_item main.js
copy_item preload.js
copy_item index.html
copy_item styles.css
copy_item renderer.js
copy_item README.md
copy_item lib
copy_item assets
copy_item bin

NATIVE_CANDIDATES=(
  "${ROOT_DIR}/WorkflowIntegration.node"
  "/Library/Application Support/Blackmagic Design/DaVinci Resolve/Developer/Workflow Integrations/Examples/SamplePlugin/WorkflowIntegration.node"
  "/Library/Application Support/Blackmagic Design/DaVinci Resolve/Developer/Workflow Integrations/Examples/SamplePromisePlugin/WorkflowIntegration.node"
)

for candidate in "${NATIVE_CANDIDATES[@]}"; do
  if [[ -f "${candidate}" ]]; then
    cp "${candidate}" "${DEST}/WorkflowIntegration.node"
    echo "Copied WorkflowIntegration.node from ${candidate}"
    break
  fi
done

if [[ ! -f "${DEST}/WorkflowIntegration.node" ]]; then
  echo "Warning: WorkflowIntegration.node was not found."
  echo "Copy it from your Resolve Studio install:"
  echo "  /Library/Application Support/Blackmagic Design/DaVinci Resolve/Developer/Workflow Integrations/Examples/SamplePlugin/WorkflowIntegration.node"
  echo "into:"
  echo "  ${DEST}/WorkflowIntegration.node"
fi

if [[ -d "${DEST}/bin/mac" ]]; then
  find "${DEST}/bin/mac" -type f -exec chmod +x {} \;
  if command -v xattr >/dev/null 2>&1; then
    xattr -dr com.apple.quarantine "${DEST}/bin/mac" >/dev/null 2>&1 || true
    xattr -dr com.apple.quarantine "${DEST}" >/dev/null 2>&1 || true
  fi
fi

if [[ -f "${DEST}/package.json" ]] && grep -q '"dependencies"' "${DEST}/package.json"; then
  if command -v npm >/dev/null 2>&1; then
    (cd "${DEST}" && npm install --omit=dev)
  else
    echo "npm was not found. Install Node.js if this plugin later gains runtime dependencies."
  fi
fi

echo "Installed ${PLUGIN_NAME} (${PLUGIN_ID}) to:"
echo "  ${DEST}"
echo "Restart DaVinci Resolve Studio, then open Workspace > Workflow Integrations > SonomaDLP."
