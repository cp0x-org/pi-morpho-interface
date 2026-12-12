#!/bin/sh
set -eu

if [ -n "${MORPHO_REST_PRIVATE_API_KEY:-}" ]; then
  MORPHO_API_HOST="private.api.morpho.org"
  MORPHO_PRIVATE_API_CONFIGURED="true"
else
  MORPHO_API_HOST="api.morpho.org"
  MORPHO_PRIVATE_API_CONFIGURED="false"
fi
export MORPHO_API_HOST MORPHO_REST_PRIVATE_API_KEY MORPHO_PRIVATE_API_CONFIGURED
envsubst '${MORPHO_API_HOST} ${MORPHO_REST_PRIVATE_API_KEY} ${MORPHO_PRIVATE_API_CONFIGURED}' \
  < /etc/nginx/morpho.conf.template \
  > /etc/nginx/conf.d/default.conf
