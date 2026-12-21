# Playwright Demo Framework

[![Playwright Tests](https://github.com/dilara2777/playwright-demo-framework/actions/workflows/ci.yml/badge.svg)](https://github.com/dilara2777/playwright-demo-framework/actions/workflows/ci.yml)
[![Playwright](https://img.shields.io/npm/v/@playwright/test?label=Playwright&color=2EAD33&logo=playwright)](https://www.npmjs.com/package/@playwright/test)
[![TypeScript](https://img.shields.io/npm/v/typescript?label=TypeScript&color=3178C6&logo=typescript)](https://www.npmjs.com/package/typescript)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A demo end-to-end test automation framework built from scratch in **Playwright + TypeScript** against the public [SauceDemo](https://www.saucedemo.com) store (login, inventory, cart, checkout), plus API, contract, network-failure, accessibility, mobile, clock and edge-case suites. 42 tests run on Chromium and Firefox (85 executions including the auth setup), all passing in about 10 seconds locally.

This is a portfolio demo project written from scratch for learning and demonstration. It is **not** company code and does not contain any proprietary work.

> Interview walkthrough: [docs/INTERVIEW_GUIDE.md](docs/INTERVIEW_GUIDE.md) explains what was built, in what order to review the code, and how to talk about it. It is kept up to date as the framework grows.

## Architecture

- **Page Object Model** — `src/pages/`: `LoginPage`, `InventoryPage`, `CartPage`, `CheckoutPage`, with `getByTestId` / `getByRole` locators and methods that read like user actions
- **Fixtures** — `src/fixtures/`: page objects and a pre-authenticated session injected via `test.extend`; the signed-in user is selectable per file with `test.use({ currentUser: 'problem' })` (default `standard`)
- **Auth** — `src/auth/login.ts` + `tests/auth.setup.ts`: login through the UI is tested once in `tests/login.spec.ts`; the setup project signs in once, saves the session to `.auth/user.json`, and every other test reuses it via `storageState` (SauceDemo has no login API; in a real product the helper would POST to the auth API and save the same session file)
- **Test data** — `src/data/`: the public demo users, checkout data, and a factory (`factory.ts`) that generates unique users, checkout info and orders per call
- **Config** — `playwright.config.ts`: base URL, setup + Chromium + Firefox projects, parallel execution, retries (1 local / 2 CI), trace on first retry, screenshot/video only on failure, HTML reporter locally and blob reports in CI
- **CI** — `.github/workflows/ci.yml`: typecheck, lint, format check, full suite on GitHub Actions, HTML report as an artifact

### Fixture lifecycle

- Every test gets a fresh browser page and fresh page objects; no state is shared between tests.
- Login through the UI is tested once in `tests/login.spec.ts`. The setup project (`tests/auth.setup.ts`, helper in `src/auth/login.ts`) signs in once, saves the session to `.auth/user.json`, and every other test reuses it via `storageState`. SauceDemo has no login API; in a real product the helper would POST to the auth API and save the same session file.
- Test data (`src/data/`) is separate from configuration (`playwright.config.ts`): users and checkout data live in one place and are imported, never hard-coded in tests.
- The signed-in user is an option fixture: override it per file with `test.use({ currentUser: 'problem' })`; the default is `standard`. Only users who can log in work here (not `lockedOut`).

```
playwright.config.ts      # baseURL, retries, trace/screenshot/video on failure, HTML reporter
eslint.config.mjs         # ESLint flat config (recommended JS + typescript-eslint)
.prettierrc.json               # Prettier: single quotes, trailing commas, print width 100
src/
  pages/                  # Page Object Model: LoginPage, InventoryPage, CartPage, CheckoutPage
  fixtures/               # test.extend fixtures (page objects + logged-in session)
  auth/                   # reusable login helper (saves the session for storageState)
  data/                   # public demo users, checkout data, test data factory
tests/
  login.spec.ts           # valid / locked-out / invalid / empty credentials
  inventory.spec.ts       # sorting, add to cart, cart badge
  cart-checkout.spec.ts   # full checkout flow + validation error + remove from cart
  api.spec.ts             # GET / POST / 404 + negative cases against JSONPlaceholder
  auth.setup.ts           # logs in once, saves session to .auth/user.json for all other tests
  network-failure.spec.ts # slow API + double-click guard, 500 + retry, abort, malformed body, offline
  api-contract.spec.ts    # response schema / contract validation
  accessibility.spec.ts   # labels, accessible names, keyboard flow, alt text
  mobile.spec.ts          # phone viewport, no horizontal overflow
  clock.spec.ts           # page.clock: payment countdown fast-forward, fixed time
  test-data.spec.ts       # test data factory uniqueness and overrides
.github/workflows/ci.yml  # GitHub Actions: Node 20, Chromium + Firefox, typecheck + lint + format check + tests
```

## Features

- **Page Object Model** with `getByTestId` / `getByRole` locators and methods that read like user actions
- **Fixtures** — page objects and a pre-authenticated session injected via `test.extend`
- **Parallel execution** (`fullyParallel`, workers per environment)
- **Retries** — 1 locally, 2 in CI
- **Flaky-test support** — trace on first retry, screenshot and video only on failure
- **Web-first assertions** — `toHaveText` / `toHaveCount` instead of instant reads like `allTextContents()` / `count()`, which do not auto-wait
- **Smoke suite** — key flows tagged `@smoke` (login, full checkout, add to cart); run with `npm run test:smoke`
- **Test tagging** — `@smoke`, `@api`, `@contract`, `@network`, `@a11y`, `@mobile`, `@clock`, `@edge`, `@data` (`npx playwright test --grep @network`)
- **API testing** in the same framework and runner via `APIRequestContext`, including negative cases (404 with an empty body, POST to an unknown route)
- **Reusable authenticated session** — setup project logs in once and saves `storageState`; only `login.spec.ts` tests the login form itself
- **Network failure modes** — route interception (`page.route()`) simulates a slow payment API (double-click sends one request), a 500 with retry, a connection abort, a malformed response body, and going offline mid-checkout; run with `npm run test:network`
- **API contract validation** — response shape, field types and nested objects are pinned down, not just status codes; run with `npm run test:contract`
- **Accessibility basics** — accessible names, labels, keyboard flow and alt text; run with `npm run test:a11y`
- **Mobile viewport and clock mocking** — phone-size layout checks and `page.clock` fast-forward for payment countdowns
- **Test data factory** — `src/data/factory.ts` generates unique users, checkout info and orders per call, with overrides
- **Empty states and rare data** — no orders / no search results / no notifications, plus missing fields, nulls, unknown status values and duplicate ids from the backend (`tests/edge-cases.spec.ts`)
- **CI sharding** — GitHub Actions splits the suite across 3 parallel shards (`--shard`), each shard runs tests in parallel with workers, and blob reports are merged into one HTML report. Retries stay at 1 locally / 2 in CI on purpose: more retries hide flaky tests instead of fixing them
- **Strict TypeScript** (`tsc --noEmit`), **ESLint** and **Prettier** — all three run in CI before the test suite
- **HTML reporter** (`playwright-report/`, uploaded as a CI artifact)

## Quality Engineering Approach

This framework is built around one idea: a test suite is only useful if engineers trust it. A red build should mean a real product problem, not a flaky test.

- **Reliable execution** — web-first assertions (`toHaveText` / `toHaveCount`) instead of instant reads that race the page; retries (1 locally, 2 in CI) with a trace on the first retry, so a retry is diagnosed, not hidden.
- **Product defects vs test instability** — a failure produces a trace, a screenshot and a video, so the cause can be told apart from a timing flake without re-running blindly.
- **CI quality gates** — typecheck, lint and format check run before the test suite, so style and type errors fail fast and never look like test failures.
- **Maintainability** — Page Objects read like user actions, test data is separate from config, and fixtures keep setup in one place, so adding a test means writing the test, not the plumbing.

## Test report

`npm test` runs the auth setup once, then 42 tests on Chromium and Firefox
(85 executions). Latest local run: **85 passed in 9.9s**.

Suite breakdown per browser:

| Suite                     | Tests | Covers                                                                     |
| ------------------------- | ----- | -------------------------------------------------------------------------- |
| `login.spec.ts`           | 4     | valid / locked-out / invalid / empty credentials (the only UI-login tests) |
| `inventory.spec.ts`       | 4     | sorting, add/remove cart, badge                                            |
| `cart-checkout.spec.ts`   | 3     | full checkout, validation error, remove from cart                          |
| `api.spec.ts`             | 5     | GET / POST / 404 + negative cases                                          |
| `api-contract.spec.ts`    | 4     | response schema, field types, nested objects                               |
| `network-failure.spec.ts` | 5     | slow API + double-click guard, 500 + retry, abort, malformed body, offline |
| `accessibility.spec.ts`   | 3     | labels, accessible names, keyboard flow, alt text                          |
| `mobile.spec.ts`          | 2     | phone viewport, no horizontal overflow                                     |
| `clock.spec.ts`           | 2     | payment countdown fast-forward, fixed time                                 |
| `edge-cases.spec.ts`      | 7     | empty states, missing fields, nulls, unknown status, duplicate ids         |
| `test-data.spec.ts`       | 3     | factory uniqueness and overrides                                           |

## Scripts

| Script                  | What it does                                          |
| ----------------------- | ----------------------------------------------------- |
| `npm test`              | Full suite, headless (Chromium + Firefox)             |
| `npm run test:ui`       | Interactive UI mode                                   |
| `npm run test:headed`   | Headed browser                                        |
| `npm run test:debug`    | Playwright inspector                                  |
| `npm run test:smoke`    | Only the `@smoke` tests (3 tests, Chromium + Firefox) |
| `npm run test:network`  | Network failure-mode tests (`@network`)               |
| `npm run test:contract` | API contract/schema tests (`@contract`)               |
| `npm run test:a11y`     | Accessibility basics (`@a11y`)                        |
| `npm run check`         | Format + lint fix + format check + lint + full suite  |
| `npm run typecheck`     | Strict TypeScript check (`tsc --noEmit`)              |
| `npm run lint`          | ESLint                                                |
| `npm run format`        | Prettier, rewrite files                               |
| `npm run format:check`  | Prettier, check only                                  |
| `npm run report`        | Open the last HTML report                             |

## How to run

```bash
npm ci
npx playwright install chromium firefox   # first time only
npm test                          # headless run
npm run test:smoke                # quick smoke run (3 tests, Chromium + Firefox)
npm run check                     # format + lint + full suite, one command
npm run test:ui                   # interactive UI mode
npm run test:headed               # headed browser
npm run report                    # open the last HTML report
npm run typecheck                 # strict TypeScript check
npm run lint                      # ESLint
npm run format                    # Prettier
```

## CI

Every push and pull request to `main` runs GitHub Actions (Ubuntu, Node 24) as four jobs:

1. **Gate** — fails fast before the suite starts: checks SauceDemo and the JSONPlaceholder API are reachable (in a product repo this is where a GraphQL health query or preview-URL check would live), and works out which tests the change affects (`scripts/affected-tests.sh`).
2. **Test** — Chromium and Firefox, sharded across 3 parallel jobs (`--shard=1/3` … `3/3`); inside each shard, tests run in parallel via workers. On pull requests only affected tests run (a `LoginPage` change runs login + accessibility; a docs-only change skips the suite); pushes to `main` always run everything. Typecheck, lint and format check run once on the first shard.
3. **Merge reports** — each shard uploads a blob report; this job combines them into one HTML report artifact (`playwright-report`, kept 14 days).
4. **PR comment** — posts one rich comment on the pull request, updated in place on every push: pass rate, passed/failed/flaky/skipped counts, retry count, test time, per-shard durations, and foldable sections for failed tests, flaky tests (passed on retry) and the slowest tests. Statistics come from `scripts/ci-summary.mjs`, which parses the merged JSON report in the merge job.

Retries stay at 2 in CI on purpose: more retries would hide flaky tests instead of fixing them.

## Test data

The demo site publishes its own credentials on the login page; they are the only credentials in this repo (no real accounts, no secrets):

| User                      | Password       |
| ------------------------- | -------------- |
| `standard_user`           | `secret_sauce` |
| `locked_out_user`         | `secret_sauce` |
| `problem_user`            | `secret_sauce` |
| `performance_glitch_user` | `secret_sauce` |
| `error_user`              | `secret_sauce` |
| `visual_user`             | `secret_sauce` |

## Running tests in Docker

Prerequisites: Docker Desktop.

```bash
docker build -t playwright-demo .
docker run --rm --ipc=host playwright-demo
```

## Running tests with docker-compose

The project ships with a `docker-compose.yml` that runs the tests next to a small demo app:

```bash
docker compose up --abort-on-container-exit --exit-code-from tests
```

## Kubernetes

The demo app can also be deployed to a local Kubernetes cluster (minikube).
Manifests live in `k8s/`. The Deployment runs 3 replicas of the demo app,
and the Service exposes it via NodePort.

    minikube start
    docker build -t demo-app:1.0 ./demo-app
    minikube image load demo-app:1.0
    kubectl apply -f k8s/deployment.yaml
    kubectl apply -f k8s/service.yaml
    minikube service demo-app
