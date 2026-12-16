#!/usr/bin/env bash
# Publica la app en AWS Amplify (app "tic-proyecto-final"). Requiere AWS CLI v2 con `aws amplifygen3` y sesión iniciada (aws login).
# Uso: ./deploy-amplify.sh [preview|production]   (por defecto: preview)
set -euo pipefail
ENV="${1:-preview}"
cd "$(dirname "$0")"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
# Solo los archivos que sirve la app (no el README, ni .git, ni este script).
cp index.html app.js style.css manifest.webmanifest icon.svg icon-192.png icon-512.png icon-maskable-512.png apple-touch-icon.png "$STAGE"/
cp -r img "$STAGE/img"
aws amplifygen3 deploy --prebuilt "$STAGE" --env "$ENV" --app tic-proyecto-final
