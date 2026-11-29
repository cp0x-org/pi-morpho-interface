#!/usr/bin/env bash
set -euo pipefail

# Builds a multi-arch image and pushes it to a registry.
#
#   ./build.sh <version>
#
# Environment overrides (all optional):
#   IMAGE             image name without tag   (default: cp0x/pi-morpho-interface, i.e. Docker Hub)
#   EXTRA_TAGS        extra tags, space-separated, e.g. "latest main"
#   PLATFORMS         target platforms         (default: linux/amd64,linux/arm64)
#   EXTRA_BUILD_ARGS  anything else to pass to `docker buildx build` (e.g. cache flags in CI)
#
# Examples:
#   ./build.sh 0.1.3
#   IMAGE=ghcr.io/cp0x-org/pi-morpho-interface EXTRA_TAGS=latest ./build.sh 0.1.3

if [ $# -ne 1 ]; then
    echo "Usage: $0 <version>"
    echo "Example: $0 0.1.3"
    exit 1
fi

VERSION="$1"
IMAGE="${IMAGE:-cp0x/pi-morpho-interface}"
PLATFORMS="${PLATFORMS:-linux/amd64,linux/arm64}"

TAG_ARGS=(-t "$IMAGE:$VERSION")
for tag in ${EXTRA_TAGS:-}; do
    TAG_ARGS+=(-t "$IMAGE:$tag")
done

# shellcheck disable=SC2206 # intentional word splitting of extra args
EXTRA_ARGS=(${EXTRA_BUILD_ARGS:-})

echo "Building $IMAGE:$VERSION (${EXTRA_TAGS:-no extra tags}) for $PLATFORMS..."

docker buildx build \
  --platform "$PLATFORMS" \
  --build-arg VITE_APP_BASE_NAME=/ \
  "${TAG_ARGS[@]}" \
  "${EXTRA_ARGS[@]}" \
  --push \
  .

echo "✅ Successfully built and pushed $IMAGE:$VERSION"
