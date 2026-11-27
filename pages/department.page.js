const { expect } = require('@playwright/test');
const env = require('../config/env');

// Department page object — real admin portal flow.
//
// Flow (har department same):
//   1. openNewApplications()        -> sidebar toggle -> New Application
//   2. openApplication(schemeName)  -> scheme name ki row ka Detail
//   3. checkDocuments(count)        -> har doc Detail -> Check -> browser back
//   4. generateApprovalLetter()     -> Generate Approval Letter -> Save & Finalize
//
// Har step me fallback hai: agar click selector na mile to direct URL par
// navigate kar deta hai, taake flow kisi ek selector ki wajah se na ruke.
class DepartmentPage {
  constructor(page) {
    this.page = page;
  }

  async shot(name) {
    await this.page.screenshot({ path: `test-results/${name}.png` }).catch(() => {});
  }

  // Department dashboard par jao (login ke baad).
  async openDashboard() {
    await this.page.goto(`${env.adminBaseUrl}/department/dashboard`, { waitUntil: 'domcontentloaded' });
    await expect(this.page).toHaveURL(/\/department\/dashboard(?:\/|$)/i, { timeout: 30000 });
  }

  // Sidebar toggle -> New Application (fallback: direct URL).
  async openNewApplications() {
    if (/\/department\/new-applications(?:\/|$)/i.test(this.page.url())) {
      await this.waitTable();
      return;
    }

    // Pehle link check karo (sidebar pehle se open ho sakta hai).
    const newAppLink = this.page.locator('a[href="/department/new-applications"]').first();
    await newAppLink.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});

    // Agar link visible nahi, sidebar toggle click karo (expand).
    if (!(await newAppLink.isVisible().catch(() => false))) {
      const toggleCandidates = [
        this.page.locator('button[data-slot="dropdown-menu-trigger"]'),
        this.page.locator('button.absolute.top-2.-right-4.rounded-full'),
        this.page.locator('button.ring-0.relative.p-3.rounded-full'),
        this.page.getByRole('button', { name: /menu|sidebar|toggle|open|expand/i })
      ];

      for (const toggle of toggleCandidates) {
        const t = toggle.first();
        if (await t.isVisible().catch(() => false)) {
          await t.click().catch(() => {});
          await this.page.waitForTimeout(env.minActionDelayMs);
          if (await newAppLink.isVisible().catch(() => false)) break;
        }
      }
      await newAppLink.waitFor({ state: 'visible', timeout: 8000 }).catch(() => {});
    }

    if (await newAppLink.isVisible().catch(() => false)) {
      await newAppLink.click().catch(() => {});
      await this.page.waitForLoadState('domcontentloaded').catch(() => {});
    }

    // Fallback: direct URL
    if (!/\/department\/new-applications(?:\/|$)/i.test(this.page.url())) {
      console.log('New Application link not found — navigating directly.');
      await this.page.goto(`${env.adminBaseUrl}/department/new-applications`, { waitUntil: 'domcontentloaded' });
    }

    await expect(this.page).toHaveURL(/\/department\/new-applications(?:\/|$)/i, { timeout: 30000 });
    await this.waitTable();
    console.log('Opened New Application list.');
  }

  // Table async load hota hai (API ke baad). Row aane tak wait karo.
  async waitTable() {
    const firstRow = this.page.locator('tr', { hasText: 'Scheme Name' }).first();
    // Header row hamesha aata hai; data rows ke liye Detail link ka wait.
    await this.page
      .locator('a[href*="/department/new-applications/details/"]')
      .first()
      .waitFor({ state: 'visible', timeout: 45000 })
      .catch(() => {});
    await firstRow.waitFor({ state: 'attached', timeout: 5000 }).catch(() => {});
  }

  // Scheme name ki row se Detail par click.
  async openApplication(schemeName) {
    const row = this.page.locator('tr', { hasText: schemeName }).first();

    // 1) Search box me scheme name + Enter (list badi ho to bhi mile).
    const search = this.page
      .getByPlaceholder(/search/i)
      .or(this.page.getByRole('textbox', { name: /search/i }))
      .first();

    if (await search.isVisible().catch(() => false)) {
      await search.fill(schemeName);
      await search.press('Enter').catch(() => {});
      await this.page.waitForTimeout(env.minActionDelayMs);
    }

    // 2) Agar search se row na mile to pages par dhoondo (Next page).
    if (!(await row.isVisible().catch(() => false))) {
      const maxPages = 15;
      for (let p = 1; p <= maxPages; p++) {
        if (await row.isVisible().catch(() => false)) break;

        const nextBtn = this.page
          .getByRole('button', { name: /next|›|»/i })
          .or(this.page.locator('button[aria-label*="next" i]'))
          .first();

        if (!(await nextBtn.isVisible().catch(() => false))) break;
        await nextBtn.click().catch(() => {});
        await this.page.waitForTimeout(env.minActionDelayMs);
      }
    }

    // 3) Row visible hone tak wait (async load).
    await expect(row).toBeVisible({ timeout: 45000 });

    const detailLink = row.getByRole('link', { name: /^detail$/i }).first();
    await expect(detailLink).toBeVisible({ timeout: 30000 });
    await detailLink.click();
    await this.page.waitForLoadState('domcontentloaded');
    await expect(this.page).toHaveURL(/\/department\/new-applications\/details\//i, { timeout: 30000 });
    console.log(`Opened application: ${schemeName}`);
  }

  // Har document ka Detail -> Check -> browser back.
  // count = kitne docs check karne hain (0 = jitne available hon).
  async checkDocuments(count = 0) {
    const docSelector = 'a[href*="/department/new-applications/details/"]';

    // Doc list async load — pehla Detail link aane tak wait.
    await this.page
      .locator(docSelector, { hasText: /^detail$/i })
      .first()
      .waitFor({ state: 'visible', timeout: 45000 })
      .catch(() => {});

    const total = await this.page.locator(docSelector, { hasText: /^detail$/i }).count();

    if (total === 0) {
      console.warn('No document Detail links found — check the document selector.');
      await this.shot('no-doc-links');
      return;
    }

    const toCheck = count > 0 ? Math.min(count, total) : total;

    for (let i = 0; i < toCheck; i++) {
      // Har iteration me dobara locate karo (DOM back-refresh ke baad badalta hai).
      const link = this.page.locator(docSelector, { hasText: /^detail$/i }).nth(i);
      await link.click();
      await this.page.waitForLoadState('domcontentloaded');

      // Doc viewer: Check button
      const checkBtn = this.page.getByRole('button', { name: /^check$/i }).first();
      await expect(checkBtn).toBeVisible({ timeout: 30000 });
      await checkBtn.click();

      // Loading -> browser back
      await this.page.waitForTimeout(env.minActionDelayMs);
      await this.page.goBack({ waitUntil: 'domcontentloaded' });
      await expect(this.page).toHaveURL(/\/department\/new-applications\/details\//i, { timeout: 30000 });
      await this.page.waitForTimeout(env.minActionDelayMs);

      console.log(`Checked document ${i + 1}/${toCheck}.`);
    }

    console.log(`Checked ${toCheck} of ${total} document(s).`);
  }

  // Generate Approval Letter -> module -> Save & Finalize.
  async generateApprovalLetter() {
    const generateBtn = this.page
      .locator('#uploadButton', { hasText: /generate approval letter/i })
      .or(this.page.getByRole('button', { name: /generate approval letter/i }))
      .first();

    await expect(generateBtn).toBeVisible({ timeout: 30000 });
    await generateBtn.click();
    await this.page.waitForTimeout(env.minActionDelayMs);

    // Module open -> scroll down -> Save & Finalize
    const finalizeBtn = this.page.getByRole('button', { name: /save & finalize/i }).first();
    await expect(finalizeBtn).toBeVisible({ timeout: 30000 });
    await finalizeBtn.scrollIntoViewIfNeeded();
    await finalizeBtn.click();
    await this.page.waitForTimeout(env.minActionDelayMs);

    console.log('Approval letter generated and finalized.');
  }
}

module.exports = { DepartmentPage };