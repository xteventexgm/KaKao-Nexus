import { chromium } from '@playwright/test';

// Solo comprueba navegador local: no consulta URLs ni usa credenciales.
const browser = await chromium.launch({ headless: true, timeout: 10000 });
try {
  const page = await browser.newPage();
  await page.setContent('<h1>QA local</h1>');
  if (await page.locator('h1').textContent() !== 'QA local') {
    throw new Error('Comprobación local de Chromium falló.');
  }
  console.log('SMOKE LOCAL OK: Chromium', browser.version());
} finally {
  await browser.close();
}
