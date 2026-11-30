import { expect, test } from '@playwright/test';

test.describe('AI Onboarding Desk · 4-Step Guided Wizard & Wire Inspector E2E', () => {
  test('hydrates AgnosticUI custom elements cleanly and opens the header Wire Inspector dialog', async ({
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
        customElements.get('ag-timeline') &&
          customElements.get('ag-collapsible') &&
          customElements.get('ag-dialog')
      );
    });

    const wireInspectorBtn = page.getByRole('button', {
      name: /Open A2UI Wire Inspector/i,
    });
    await expect(wireInspectorBtn).toBeVisible();
    await wireInspectorBtn.click();

    const wireDialogHost = page.locator('ag-dialog').filter({
      hasText: 'A2UI v1.0 Protocol Wire Inspector',
    });
    await expect(wireDialogHost).toBeVisible();
    await expect(wireDialogHost).toContainText('createSurface');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('auto-routes persona intent from Mode B prompt and advances to Step 2 via Scenario Presets', async ({
    page,
  }) => {
    await page.goto('/');

    const fteButton = page.getByRole('button', { name: /Full-Time Employee/i });
    await expect(fteButton).toHaveAttribute('aria-pressed', 'true');

    // Switch to Mode B: Custom AI Prompt
    await page.getByRole('tab', { name: /Mode B: Custom AI Prompt/i }).click();
    await page
      .getByLabel(/Tailor Generative Surface/i)
      .fill('20h/wk security contractor compliance check');
    await page.getByRole('button', { name: /Stream Surface/i }).click();

    // Advances to Step 2 and renders External Contractor surface
    await expect(page.locator('a2ui-surface ag-card')).toBeVisible();
    await expect(page.locator('a2ui-surface ag-card')).toContainText(
      'External Contractor'
    );

    // Jump back to Step 1, switch back to Mode A tab, and click a Scenario Preset
    await page
      .getByRole('button', { name: /1\s*Persona/i })
      .first()
      .click();
    await page
      .getByRole('tab', { name: /Mode A: Role & Scenario Presets/i })
      .click();
    await page
      .getByRole('button', { name: 'SOC2 Webhook Vendor Partner' })
      .click();

    await expect(page.locator('a2ui-surface ag-card')).toContainText(
      'Enterprise Vendor'
    );
  });

  test('enforces step validation gates, disables Step 4 submit until policy checkbox is checked, persists to Audit Ledger, and approves on detail route', async ({
    page,
  }) => {
    await page.goto('/');

    // Step 1 -> Step 2
    await page
      .getByRole('button', { name: /Next: Identity Details/i })
      .click();
    await expect(page.locator('a2ui-surface ag-card')).toBeVisible();

    // Attempt Step 2 -> Step 3 with empty required identity fields (must block)
    await page
      .getByRole('button', { name: /Next: Provisioning/i })
      .click();
    await expect(
      page.getByText(/Please fix the following before continuing/i)
    ).toBeVisible();

    // Fill Step 2 required identity inputs and advance Step 2 -> Step 3 -> Step 4
    const step2Inputs = page.locator('a2ui-surface ag-input input');
    await step2Inputs.first().fill('Ada Lovelace');
    await step2Inputs.nth(1).fill('ada.lovelace@acme.io');

    await page
      .getByRole('button', { name: /Next: Provisioning/i })
      .click();
    await page
      .getByRole('button', { name: /Next: Compliance Review/i })
      .click();

    // Step 4 shows Live Data Model Summary
    await expect(page.getByText(/Live Data Model Summary/i)).toBeVisible();
    await expect(
      page.locator('dd').filter({ hasText: 'Ada Lovelace' }).first()
    ).toBeVisible();

    // Obligatory policy acknowledgment checkbox gates the bottom-right Step 4 submit button
    const submitAgButton = page
      .locator('ag-button')
      .filter({ hasText: 'Submit FTE Onboarding' })
      .first();
    const nativeSubmitButton = submitAgButton.locator('button').first();
    await expect(nativeSubmitButton).toBeDisabled();

    // Check the obligatory security policy checkbox and verify submit becomes enabled
    await page
      .locator('a2ui-surface ag-checkbox input[type="checkbox"]')
      .first()
      .check({ force: true });
    await expect(nativeSubmitButton).toBeEnabled();

    await submitAgButton.click();

    // Post-submission congratulatory alert replaces collapsible wizard
    await expect(
      page.getByText('Ada Lovelace onboarding request successfully submitted!')
    ).toBeVisible();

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

  test('persists Dark Mode and Emerald Grove skin selection across full reload via SSR cookies and exposes Docs link in settings', async ({
    page,
  }) => {
    await page.goto('/');

    await page.locator('ag-icon-button').first().click();

    const settingsDialog = page.getByRole('dialog', {
      name: 'Appearance and runtime settings',
    });
    await expect(settingsDialog).toBeVisible();
    await expect(
      settingsDialog.getByRole('link', { name: /AgnosticUI A2UI Docs/i })
    ).toBeVisible();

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
