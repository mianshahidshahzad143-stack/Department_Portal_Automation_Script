// Interactive department-side runner.
//
// Flow:
//   1. Scheme name (config/departments.js -> SCHEME_NAME) — run par confirm/override.
//   2. Department list + credentials dikhao / confirm karo (config/departments.js).
//   3. Har department ka same flow loop karo:
//        login -> New Application -> scheme Detail -> docs Check (per-dept count)
//        -> Generate Approval Letter -> Save & Finalize -> logout
//
// Run:  node run-flow.js
// ---------------------------------------------------------------------------

'use strict';

const readline = require('readline');
const { chromium } = require('@playwright/test');

const env = require('./config/env');
const { SCHEME_NAME, DEPARTMENTS } = require('./config/departments');
const { loginDepartment } = require('./helpers/login');
const { DepartmentPage } = require('./pages/department.page');

// Single shared readline so piped/typed input is read line-by-line in order.
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

function ask(question) {
  return new Promise(resolve => rl.question(question, answer => resolve(answer.trim())));
}

// If stdin is piped (non-interactive), auto-answer prompts so the run
// never blocks: scheme = config, confirm = yes.
function isPiped() {
  return !process.stdin.isTTY;
}

function pause(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
  const piped = isPiped();

  // 1) Scheme name (centralized config se; run par confirm/override)
  console.log(`\nScheme name (config): ${SCHEME_NAME}`);
  let schemeName = SCHEME_NAME;
  if (!piped) {
    const schemeInput = await ask('Scheme name par enter dabao (ya naya naam likho): ');
    schemeName = schemeInput || SCHEME_NAME;
  }
  if (!schemeName) {
    console.error('Scheme name zaroori hai. Aborted.');
    process.exit(1);
  }
  console.log(`Selected scheme: ${schemeName}`);

  // 2) Department list + creds
  if (!DEPARTMENTS.length) {
    console.error(
      '\nNo departments configured. Edit config/departments.js (name, email, password, docCheckCount).'
    );
    process.exit(1);
  }

  // Optional: run only specific departments by 1-based number, e.g.
  //   node run-flow.js 2 3 4 5
  const only = process.argv.slice(2).map(Number).filter(n => Number.isInteger(n) && n >= 1);
  const selected = only.length
    ? only.map(n => ({ dept: DEPARTMENTS[n - 1], n })).filter(x => x.dept)
    : DEPARTMENTS.map((dept, i) => ({ dept, n: i + 1 }));

  console.log('\nDepartments (config/departments.js):');
  selected.forEach(({ dept, n }) => {
    console.log(`  ${n}. ${dept.name} | ${dept.email} | docs: ${dept.docCheckCount || 'all'}`);
  });

  if (!piped) {
    const confirm = await ask('\nYeh departments process karne hain? (y/n): ');
    if (!/^y(es)?$/i.test(confirm)) {
      console.log('Aborted.');
      process.exit(0);
    }
  }

  rl.close();

  // 3) Har department ka flow
  const browser = await chromium.launch({ headless: env.headless });

  for (const [index, { dept }] of selected.entries()) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const deptPage = new DepartmentPage(page);

    console.log(`\n================ ${index + 1}/${selected.length}: ${dept.name} ================`);

    try {
      await loginDepartment(page, { email: dept.email, password: dept.password });

      await deptPage.openDashboard();
      await deptPage.openNewApplications();
      await deptPage.openApplication(schemeName);
      await deptPage.checkDocuments(dept.docCheckCount);
      await deptPage.generateApprovalLetter();

      // Logout / profile click removed (per request).
      console.log(`[OK] ${dept.name} complete.`);
    } catch (error) {
      console.error(`[FAIL] ${dept.name}: ${error.message}`);
      await page.screenshot({ path: `test-results/${dept.name.replace(/[^A-Za-z0-9]+/g, '_')}-failure.png` }).catch(() => {});
    } finally {
      await pause(env.minActionDelayMs);
      await context.close();
    }
  }

  await browser.close();
  console.log('\nAll departments processed.');
}

run().catch(error => {
  console.error(error);
  process.exit(1);
});