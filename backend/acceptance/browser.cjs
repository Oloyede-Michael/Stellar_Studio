const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { chromium } = require('playwright-core');

// Match the dashboard's srcdoc sandbox and content security policy.
const previewHeader = '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src data:; style-src data:; img-src data:; base-uri \'none\'; form-action \'none\'">';

async function crowdfunding(frame) {
  const locator = (id) => frame.locator(`#${id}`);
  const button = (name) => locator('list').getByRole('button', { name });
  const balance = async () => {
    const value = await locator('balance').innerText();
    assert.match(value.trim(), /^\d+(?:\.\d+)?$/, 'The connected wallet should show a numeric balance');
    return Number(value);
  };

  async function create(goal) {
    const time = Number(await locator('clock').innerText());
    assert(Number.isSafeInteger(time) && time >= 0, 'The preview should show the current ledger time');
    await locator('goal').fill(String(goal));
    await locator('deadline').fill(String(time + 1));
    await locator('create').click();
  }

  async function pledge() {
    const amount = locator('pledge-amount');
    if (await amount.isVisible()) await amount.fill('10');
    const before = await balance();
    await button(/^pledge\b/i).click();
    assert.equal(await balance(), before - 10, 'Clicking Pledge should move 10 tokens into escrow');
  }

  await locator('connect').click();
  const creatorBalance = await balance();
  await create(20);
  await pledge();
  await pledge();
  assert.equal(await button(/^collect\b/i).isVisible(), false, 'Collection should wait until the deadline');
  await locator('advance').click();
  await button(/^collect\b/i).click();
  assert.equal(await balance(), creatorBalance, 'The creator should collect all escrowed tokens');
  assert.equal(await button(/^collect\b/i).isVisible(), false, 'A collected campaign cannot be paid twice');

  await create(20);
  await locator('switch').click();
  const contributorBalance = await balance();
  await pledge();
  await locator('advance').click();
  await button(/^claim refund\b/i).click();
  assert.equal(await balance(), contributorBalance, 'The contributor should get their pledge back');
  assert.equal(await button(/^claim refund\b/i).isVisible(), false, 'The refund button must disappear after claiming');
}

async function main() {
  const [suite, file] = process.argv.slice(2);
  const preview = readFileSync(file, 'utf8');
  const browser = await chromium.launch({ executablePath: process.env.STELLA_CHROMIUM || '/usr/bin/chromium' });
  const errors = [];
  const blockedForms = [];
  try {
    const page = await browser.newPage({ acceptDownloads: false });
    page.setDefaultTimeout(5000);
    page.on('pageerror', (error) => {
      if (errors.length < 5) errors.push(error.message.slice(0, 500));
    });
    page.on('console', (message) => {
      if (/Blocked form submission.*allow-forms/i.test(message.text())) blockedForms.push(message.text());
    });
    const srcdoc = (previewHeader + preview).replaceAll('&', '&amp;').replaceAll('"', '&quot;')
      .replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    await page.setContent(`<iframe sandbox="allow-scripts" width="960" height="680" srcdoc="${srcdoc}"></iframe>`,
      { waitUntil: 'load', timeout: 15000 });
    const frame = page.frameLocator('iframe');
    await frame.locator('meta[http-equiv="Content-Security-Policy"]').waitFor({ state: 'attached' });
    assert.equal(errors.length, 0, 'The preview must start without JavaScript errors');
    console.log('Browser startup passed in the isolated preview frame.');
    if (suite === 'crowdfunding') {
      await crowdfunding(frame);
      console.log('Crowdfunding browser checks passed for campaign creation, pledging, collection, and refunds.');
    }
    if (suite === 'event-check-in') {
      const count = frame.locator('#count');
      await frame.getByRole('button', { name: 'Check in', exact: true }).click();
      assert.equal(await count.textContent(), '1 guest checked in');
      assert.equal(await frame.getByRole('button', { name: 'Already checked in' }).isDisabled(), true);
      await frame.getByLabel('Try as').selectOption('Jordan');
      await frame.getByRole('button', { name: 'Check in', exact: true }).click();
      assert.equal(await count.textContent(), '2 guests checked in');
      await frame.getByLabel('Try as').selectOption('Avery');
      assert.equal(await frame.getByRole('button', { name: 'Already checked in' }).isDisabled(), true);
      console.log('Event check-in preview passed for two guests and duplicate check-ins.');
    }
    await frame.locator('button:visible, input:visible').evaluateAll((controls) => {
      for (const control of controls) {
        const form = control.form;
        if (!form || control.type !== 'submit' || control.matches(':disabled') || !control.isConnected) continue;
        // Probe whether activation reaches native submission even when required fields start empty.
        const previous = form.noValidate;
        form.noValidate = true;
        try {
          control.click();
        } finally {
          form.noValidate = previous;
        }
      }
    });
    assert.equal(blockedForms.length, 0, 'A preview action tried to submit a form. The Studio iframe blocks ' +
      'native submission. Use a type="button" click handler and handle Enter in the input.');
    assert.equal(errors.length, 0, 'Preview controls must run without JavaScript errors');
  } catch (error) {
    // Prefer the underlying JavaScript error over later selector or balance failures.
    if (errors.length) throw new Error(`Preview JavaScript failed: ${errors.join('; ')}`);
    throw error;
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
