#!/usr/bin/env bash
# Maps changed files to the test files that cover them.
# Usage: scripts/affected-tests.sh <base-ref>
# Prints a space-separated list of spec files, or ALL for the full suite,
# or NONE when nothing testable changed (docs only).
set -euo pipefail

BASE_REF="${1:-origin/main}"
CHANGED="$(git diff --name-only "${BASE_REF}...HEAD" 2>/dev/null || git diff --name-only HEAD~1 2>/dev/null || true)"

if [ -z "${CHANGED}" ]; then
  echo "ALL"
  exit 0
fi

# Framework-wide changes affect everything.
if echo "${CHANGED}" | grep -Eq '^(playwright\.config\.ts|package(-lock)?\.json|tsconfig\.json|src/fixtures/|src/auth/|\.github/workflows/)'; then
  echo "ALL"
  exit 0
fi

SPECS=""
add() {
  case " ${SPECS} " in
    *" $1 "*) ;;
    *) SPECS="${SPECS} $1" ;;
  esac
}

while IFS= read -r file; do
  case "${file}" in
    tests/*.spec.ts) add "${file}" ;;
    tests/auth.setup.ts) echo "ALL"; exit 0 ;;
    src/pages/LoginPage.ts) add "tests/login.spec.ts"; add "tests/accessibility.spec.ts" ;;
    src/pages/InventoryPage.ts) add "tests/inventory.spec.ts"; add "tests/mobile.spec.ts"; add "tests/accessibility.spec.ts" ;;
    src/pages/CartPage.ts|src/pages/CheckoutPage.ts) add "tests/cart-checkout.spec.ts"; add "tests/edge-cases.spec.ts" ;;
    src/data/factory.ts) add "tests/test-data.spec.ts" ;;
    src/data/users.ts) add "tests/login.spec.ts"; add "tests/cart-checkout.spec.ts" ;;
    src/*) echo "ALL"; exit 0 ;;
    *.md|demo-app/*|k8s/*|docker*|Dockerfile) ;;
    *) ;;
  esac
done <<< "${CHANGED}"

SPECS="$(echo "${SPECS}" | xargs || true)"
if [ -z "${SPECS}" ]; then
  echo "NONE"
else
  echo "${SPECS}"
fi
