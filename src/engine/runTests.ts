import { runHeadlessDeterminismCheck } from './headlessCheck.ts';

const result = runHeadlessDeterminismCheck();

console.log(`\nECHOES Headless Simulation & Regression Test Suite`);
console.log(`==================================================`);
for (const c of result.checks) {
  const icon = c.passed ? 'PASS' : 'FAIL';
  console.log(`[${icon}] (${c.category}) ${c.name}`);
  console.log(`       ${c.detail}`);
}
console.log(`--------------------------------------------------`);
console.log(
  `Result: ${result.totalPassed}/${result.totalChecks} checks passed in ${result.durationMs}ms`
);

if (!result.passed) {
  process.exit(1);
}
