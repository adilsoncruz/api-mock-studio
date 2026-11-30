#!/bin/sh
# ==============================================================================
# Mock Proxy Official Installer & Production Safety Gate (Open Source)
# https://github.com/adilsoncruz/api-mock-studio
#
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/adilsoncruz/api-mock-studio/feat/standalone-aws-mock-proxy/install.sh | sh
# ==============================================================================
set -e

VERSION="${MOCK_PROXY_VERSION:-latest}"
REPO="${MOCK_PROXY_REPO:-adilsoncruz/api-mock-studio}"
DEST_DIR="${MOCK_PROXY_DEST:-/usr/local/bin}"

# 1. Detect Git branch (works in standard Git or CI runners: GitHub Actions, GitLab CI, Bitbucket)
BRANCH="${GIT_BRANCH:-${GITHUB_REF_NAME:-${CI_COMMIT_REF_NAME}}}"
if [ -z "$BRANCH" ] && [ -d .git ]; then
    BRANCH=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || true)
fi

# 2. Production Safety Check: Block on production, release, or hotfix branches
case "$BRANCH" in
  main|master|release/*|release-*|hotfix/*|hotfix-*)
    echo ">> [Mock Proxy Installer] Production/Hotfix branch detected ('${BRANCH:-production}')."
    echo ">> [Mock Proxy Installer] Safety gate active: removing local mock files and skipping installation."
    rm -f ./mocks.json ./mocks.yaml ./mocks.yml "${DEST_DIR}/mock-proxy" 2>/dev/null || true
    exit 0
    ;;
  *)
    if [ -n "$BRANCH" ]; then
        echo ">> [Mock Proxy Installer] Non-production branch detected ('$BRANCH'). Proceeding with installation."
    else
        echo ">> [Mock Proxy Installer] Branch not identified. Proceeding with installation."
    fi
    ;;
esac

# 3. Detect Operating System
OS=$(uname -s | tr '[:upper:]' '[:lower:]')
case "$OS" in
  linux*)  OS="linux" ;;
  darwin*) OS="darwin" ;;
  *)
    echo ">> [Mock Proxy Installer] Error: Unsupported OS '$OS'"
    exit 1
    ;;
esac

# 4. Detect CPU Architecture
ARCH=$(uname -m)
case "$ARCH" in
  x86_64|amd64)   ARCH="amd64" ;;
  aarch64|arm64)  ARCH="arm64" ;;
  *)
    echo ">> [Mock Proxy Installer] Error: Unsupported architecture '$ARCH'"
    exit 1
    ;;
esac

# 5. Resolve Download URL
if [ "$VERSION" = "latest" ]; then
    DOWNLOAD_URL="https://github.com/${REPO}/releases/latest/download/mock-proxy-${OS}-${ARCH}"
else
    DOWNLOAD_URL="https://github.com/${REPO}/releases/download/${VERSION}/mock-proxy-${OS}-${ARCH}"
fi

echo ">> [Mock Proxy Installer] Downloading Mock Proxy (${OS}/${ARCH}) from:"
echo "   $DOWNLOAD_URL"

mkdir -p "$DEST_DIR"

# Download binary using curl or wget
if command -v curl >/dev/null 2>&1; then
    curl -fsSL "$DOWNLOAD_URL" -o "${DEST_DIR}/mock-proxy" || {
        echo ">> [Mock Proxy Installer] Fallback to primary binary name..."
        curl -fsSL "https://github.com/${REPO}/releases/latest/download/mock-proxy" -o "${DEST_DIR}/mock-proxy"
    }
elif command -v wget >/dev/null 2>&1; then
    wget -qO "${DEST_DIR}/mock-proxy" "$DOWNLOAD_URL" || {
        echo ">> [Mock Proxy Installer] Fallback to primary binary name..."
        wget -qO "${DEST_DIR}/mock-proxy" "https://github.com/${REPO}/releases/latest/download/mock-proxy"
    }
else
    echo ">> [Mock Proxy Installer] Error: curl or wget is required to install mock-proxy."
    exit 1
fi

chmod +x "${DEST_DIR}/mock-proxy"
echo ">> [Mock Proxy Installer] Successfully installed at ${DEST_DIR}/mock-proxy"
"${DEST_DIR}/mock-proxy" --help >/dev/null 2>&1 || true
echo ">> [Mock Proxy Installer] Ready for non-production environments!"
