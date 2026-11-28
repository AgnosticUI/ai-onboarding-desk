import { expect, test } from '@playwright/test';

test.describe('AI Onboarding Desk · Broad Behavioral Sanity E2E', () => {
  test('hydrates AgnosticUI custom elements cleanly with zero console or page errors', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/');

    await expect(page.locator('h1').first()).toBeVisible();

    await page.waitForFunction(() => {
      return Boolean(
        customElements.get('a2ui-surface') && customElements.get('ag-card')
      );
    });

    await expect(page.locator('a2ui-surface ag-card')).toBeVisible();
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('auto-routes persona intent from prompt text and supports one-click scenario presets', async ({
    page,
  }) => {
    await page.goto('/');

    const fteButton = page.getByRole('button', { name: /Full-Time Employee/i });
    const contractorButton = page.getByRole('button', {
      name: /External Contractor/i,
    });
    const vendorButton = page.getByRole('button', {
      name: /Enterprise Vendor/i,
    });

    await expect(fteButton).toHaveAttribute('aria-pressed', 'true');

    await page
      .getByLabel(/Tailor Generative Surface/i)
      .fill('20h/wk security contractor compliance check');
    await page.getByRole('button', { name: 'Stream Surface' }).click();

    await expect(contractorButton).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('a2ui-surface ag-card')).toContainText(
      'External Contractor'
    );

    await page
      .getByRole('button', { name: 'SOC2 Webhook Vendor Partner' })
      .click();

    await expect(vendorButton).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('a2ui-surface ag-card')).toContainText(
      'Enterprise Vendor'
    );
  });

  test('enforces FACE validation, fills valid sample data, persists to Audit Ledger, and approves on detail route', async ({
    page,
  }) => {
    await page.goto('/');

    await page.getByRole('button', { name: 'Check FACE' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: /FACE validation flagged/i })
    ).toBeVisible();

    await page.getByRole('button', { name: 'Fill Valid Sample' }).click();
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: /Populated valid FTE sample values/i })
    ).toBeVisible();

    await page.locator('a2ui-surface ag-button').first().click();

    const auditRecordLink = page.getByRole('link', {
      name: /Open Audit Record/i,
    });
    await expect(auditRecordLink).toBeVisible();

    const ledgerSection = page.getByRole('region', {
      name: 'Live onboarding request ledger',
    });
    await expect(ledgerSection).toContainText('Ada Lovelace');

    await auditRecordLink.click();
    await expect(page).toHaveURL(/\/requests\/req_fte_/);
    await expect(
      page.getByRole('heading', { name: 'Ada Lovelace' })
    ).toBeVisible();

    const reviewInputs = page.locator('ag-input input');
    await reviewInputs.first().fill('ops-reviewer@acme.io');
    await reviewInputs
      .nth(1)
      .fill('Verified hardware and security policy in Playwright E2E.');
    await page.locator('ag-button').filter({ hasText: /Approve/i }).first().click();

    await expect(
      page.getByRole('region', { name: 'Immutable compliance audit trail' })
    ).toContainText('ops-reviewer@acme.io');
  });

  test('persists Dark Mode and Emerald Grove skin selection across full reload via SSR cookies', async ({
    page,
  }) => {
    await page.goto('/');

    await page.locator('ag-icon-button').first().click();

    const settingsDialog = page.getByRole('dialog', {
      name: 'Appearance and runtime settings',
    });
    await expect(settingsDialog).toBeVisible();

    await settingsDialog.getByRole('button', { name: 'dark' }).click();
    await settingsDialog
      .getByRole('button', { name: 'Emerald Grove' })
      .click();

    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(html).toHaveAttribute('data-skin', 'emerald');

    await page.reload();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-skin', 'emerald');
  });
});
