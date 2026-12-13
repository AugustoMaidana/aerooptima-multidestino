#!/usr/bin/env bash
# Ejecuta los tests E2E archivo a archivo (más fácil de depurar). Uso: tests/run-e2e.sh [patrón]
set -u
export PW_CHROMIUM="${PW_CHROMIUM:-}"
fail=0
for f in tests/e2e/${1:-*}.test.js; do
  echo "== $f"; node --test --test-reporter=spec --test-timeout=180000 "$f" 2>&1 | grep -E "✖|ℹ (pass|fail)" ; [ "${PIPESTATUS[0]}" -eq 0 ] || fail=1
done
exit $fail
