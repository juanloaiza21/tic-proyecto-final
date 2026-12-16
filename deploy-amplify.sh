#!/usr/bin/env bash
# Publica la app en AWS Amplify (app "tic-proyecto-final"). Requiere AWS CLI v2 con `aws amplifygen3` y sesión iniciada (aws login).
# Uso: ./deploy-amplify.sh [preview|production]   (por defecto: preview)
set -euo pipefail
ENV="${1:-preview}"
cd "$(dirname "$0")"
# Amplify compila el sitio (scripts/build.mjs, según amplify.jsonc) y aplica las migraciones de migrations/.
aws amplifygen3 deploy --env "$ENV" --app tic-proyecto-final
