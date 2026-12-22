#!/usr/bin/env node
/**
 * Builds ci-summary.json from Playwright's merged JSON report.
 *
 * The PR comment job reads this file and renders a rich summary:
 * totals, pass rate, flaky tests (passed only after a retry), failed
 * tests, and total duration. Keeping the parsing here, in a tested
 * script, keeps the workflow YAML readable.
 *
 * Usage: node scripts/ci-summary.mjs <results.json> <ci-summary.json>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';

const [inputPath = 'results.json', outputPath = 'ci-summary.json'] = process.argv.slice(2);
const report = JSON.parse(readFileSync(inputPath, 'utf8'));

const tests = [];

function walkSuites(suites, titlePath = []) {
  for (const suite of suites ?? []) {
    const path = suite.title ? [...titlePath, suite.title] : titlePath;
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        const results = test.results ?? [];
        const last = results[results.length - 1];
        tests.push({
          title: [...path, spec.title].filter(Boolean).join(' › '),
          project: test.projectName ?? '',
          status: test.status, // expected | unexpected | flaky | skipped
          retries: Math.max(0, results.length - 1),
          durationMs: results.reduce((sum, result) => sum + (result.duration ?? 0), 0),
          // Playwright errors carry ANSI color codes; strip them so the
          // PR comment shows readable text instead of escape sequences.
          error:
            last?.error?.message
              // eslint-disable-next-line no-control-regex
              ?.replace(/\u001b\[[0-9;]*m/g, '')
              .split('\n')
              .find((line) => line.trim().length > 0) ?? null,
        });
      }
    }
    walkSuites(suite.suites, path);
  }
}

walkSuites(report.suites);

const byStatus = (status) => tests.filter((test) => test.status === status);
const passed = byStatus('expected');
const failed = byStatus('unexpected');
const flaky = byStatus('flaky');
const skipped = byStatus('skipped');
const totalDurationMs = tests.reduce((sum, test) => sum + test.durationMs, 0);

const summary = {
  total: tests.length,
  passed: passed.length,
  failed: failed.length,
  flaky: flaky.length,
  skipped: skipped.length,
  passRate:
    tests.length === 0
      ? 100
      : Math.round(((passed.length + flaky.length) / tests.length) * 1000) / 10,
  totalDurationMs,
  totalRetries: tests.reduce((sum, test) => sum + test.retries, 0),
  failedTests: failed.map(({ title, project, retries, error }) => ({
    title,
    project,
    retries,
    error,
  })),
  flakyTests: flaky.map(({ title, project, retries }) => ({ title, project, retries })),
  slowestTests: [...tests]
    .sort((a, b) => b.durationMs - a.durationMs)
    .slice(0, 5)
    .map(({ title, project, durationMs }) => ({ title, project, durationMs })),
};

writeFileSync(outputPath, JSON.stringify(summary, null, 2));
process.stdout.write(
  `CI summary: ${summary.passed + summary.flaky}/${summary.total} passed ` +
    `(${summary.passRate}%), ${summary.failed} failed, ${summary.flaky} flaky, ` +
    `${summary.skipped} skipped, ${(totalDurationMs / 1000).toFixed(1)}s of test time\n`,
);
