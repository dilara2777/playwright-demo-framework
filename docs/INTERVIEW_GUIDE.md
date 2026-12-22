# Playwright demo framework: разбор кода и история для интервью

> Живой документ: обновляем по мере развития фреймворка, чтобы перед любым
> интервью можно было быстро освежить, что здесь сделано и почему.

Подготовлено 21 декабря 2026, после расширения фреймворка на Маке
(`/Users/db/Developer/Projects/playwright-demo-framework`).
Состояние на момент написания: `npm run check` на Маке зелёный, 85 passed за 9.9s.
Push ветки, PR и включение ruleset ещё не подтверждены, это твои шаги.

## Что сегодня добавилось, одной картой

- `tests/network-failure.spec.ts` — медленный API и защита от двойного клика,
  ошибка 500 и retry, обрыв соединения, битый JSON, offline посреди checkout.
- `tests/api-contract.spec.ts` — contract/schema validation ответов API.
- `tests/accessibility.spec.ts` — labels, accessible names, клавиатура, alt text.
- `tests/mobile.spec.ts` — телефонный viewport, нет горизонтального скролла.
- `tests/clock.spec.ts` — `page.clock`, countdown платежа, фиксированное время.
- `tests/edge-cases.spec.ts` — пустые состояния и редкие сценарии: нет заказов,
  нет уведомлений, поиск без результатов, missing fields и null, неизвестный
  статус бэкенда, дублирующиеся id, payload без ожидаемых массивов.
- `src/data/factory.ts` + `tests/test-data.spec.ts` — фабрика тестовых данных.
- Auth: `tests/auth.setup.ts` логинится один раз и сохраняет storageState
  в `.auth/user.json`, Chromium и Firefox переиспользуют сессию.
  Форма логина тестируется только в `login.spec.ts`, он стартует разлогиненным.
  Helper: `src/auth/login.ts`.
- CI (`.github/workflows/ci.yml`), четыре job, как в твоём настоящем проекте:
  1. Gate: проверка здоровья окружения (SauceDemo 200, API здоров) и подсчёт
     затронутых тестов через `scripts/affected-tests.sh`.
  2. Test: 3 шарда параллельно, внутри каждого workers. На PR только
     затронутые тесты, на push в main вся сьюта.
  3. Merge reports: blob-отчёты шардов склеиваются в один HTML.
  4. PR comment: один богатый комментарий, обновляется на месте: pass rate,
     passed/failed/flaky/skipped, retries, время, длительности Shard 1/3..3/3,
     сворачиваемые блоки failed, flaky (passed on retry) и slowest tests.
     Статистику считает `scripts/ci-summary.mjs` из merged JSON-отчёта.
- Branch protection (ruleset `Protect main`): merge недоступен, пока
  обязательные проверки не зелёные. Настраивается после первого прогона CI,
  иначе проверок нет в списке.

Честные оговорки, которые уже написаны в коде и README:
у SauceDemo нет настоящего login API, сессия это cookie, поэтому setup
логинится через UI один раз. В реальном проекте helper делал бы POST
на /api/login и сохранял ту же сессию. Страница оплаты в network-тестах
фейковая, внутри теста через `setContent`, запросы перехватывает `page.route()`.
GraphQL у SauceDemo нет, gate проверяет доступность сайта и API; в настоящем
проекте там была бы GraphQL health query и проверка preview URL.

## Порядок разбора кода вместе

1. Auth и storageState: `tests/auth.setup.ts`, `src/auth/login.ts`,
   конфиг проектов в `playwright.config.ts`, `login.spec.ts`.
2. Network failure: `tests/network-failure.spec.ts`, особенно медленный API
   и двойной клик.
3. Contract и edge cases: `tests/api-contract.spec.ts`, `tests/edge-cases.spec.ts`.
4. CI: `.github/workflows/ci.yml` сверху вниз (gate, test, merge-reports,
   pr-comment) и `scripts/affected-tests.sh`.
5. Остальное по остаточному принципу: accessibility, mobile, clock, factory.

## История на 90 секунд, выучить к техническому этапу

I keep a public Playwright framework in TypeScript that mirrors how I worked
in production. The suite has 42 tests across Chromium and Firefox, 85
executions, and runs in about ten seconds locally.

Three things I care about most. First, failure modes: I use route
interception to simulate a slow API, a 500 error, a broken response and
offline mode, and I check the UI protects the user, for example the Pay
button is disabled while a request is in flight, so a double click cannot
create a double charge. Second, contract and edge cases: I validate the
shape of API responses and test empty states and unexpected backend data,
because that is where real users get hurt. Third, the pipeline: CI starts
with a gate that checks the environment is healthy, runs only the tests
affected by a pull request, shards the suite across three machines with
parallel workers inside each shard, posts one updating comment on the PR,
and branch protection blocks merge until every required check is green.

We keep retries low on purpose, one locally and two in CI. A test that
needs three attempts is not a green test, it is a bug in the test or the
product, and I would rather see it and fix it with a trace.

## Вероятные вопросы и короткие ответы

**Sharding vs workers, в чём разница?**
Workers are parallelism inside one machine. Sharding splits the suite
across machines. We use both: three shards in CI, parallel workers inside
each shard. Locally sharding gives nothing, the suite is already fast.

**Почему не 3 retry, было бы стабильнее?**
Retries hide flaky tests instead of fixing them, and they slow the suite
down. We keep one retry locally and two in CI, capture a trace on first
retry, and fix the root cause.

**Affected tests: а если скрипт ошибётся и пропустит нужный тест?**
That is the real risk, so the mapping is conservative: changes to config,
fixtures or shared code run everything, and a push to main always runs the
full suite. Affected selection is a PR speed optimization, not the only
safety net.

**StorageState: это безопасно?**
The saved session is a local test artifact, gitignored, for a test account
only. In a real project the same pattern uses a dedicated test user and
secrets from CI, never a real user session.

**Route mocking: не тестируете ли вы свои же моки?**
For failure modes, yes, deliberately: a real backend will not reliably
return a 500, a broken JSON or a 5 second delay on demand. Happy paths run
against the real site and API, failure paths are simulated. Both layers
are needed.

**Contract testing vs schema validation?**
What I have here is schema validation of responses: fields, types, required
values. Full contract testing with a provider would be the next step, for
example Pact. I am honest about that boundary.

**Gate job: что если gate сам упадёт из-за сети?**
Then we fail fast and cheap, before spending minutes on the suite, and the
PR comment shows it was the gate, not the tests. That distinction saves
debugging time.

**Почему merge блокируется, это же соло-проект?**
Because the process is the point. No commit reaches main without the gate
and the tests, the same as in a real team. For docs-only changes the suite
is skipped and GitHub counts skipped required checks as passed, so small
changes stay fast.

## Как это ложится на описание роли SDET / verification

- Edge cases, failure modes, real-world scenarios: network-failure и
  edge-cases тесты, двойной клик как защита от double charge.
- Contract testing назван прямо: api-contract, с честной границей про Pact.
- Mocking, stubbing, test data management: `page.route()`, factory.
- CI/CD и merge gates: gate, affected tests, sharding, PR comment,
  branch protection. Это verification and release rigor.
- Prevention over detection: retries низкие, flaky чиним по trace,
  merge физически невозможен при красных проверках.
- AI-produced work: этот фреймворк частично писался с AI-помощником, а ты
  проверяла каждый тест прогоном и разбором кода. На интервью честно так и
  говори: I use AI tools, and I verify their output the same way I verify
  human-written code, by running it and reading it.

## Как поддерживать этот гайд

- После каждого заметного изменения фреймворка: обновить раздел «что добавлено»,
  историю на 90 секунд и ответы на вопросы, если поведение изменилось.
- Перед интервью: перечитать историю вслух один раз и пройти порядок разбора кода.
- Честные оговорки держать актуальными: что здесь настоящее, а что демо-упрощение.
