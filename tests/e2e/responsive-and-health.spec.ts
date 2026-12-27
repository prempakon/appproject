import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile', width: 360, height: 800 },
  { name: 'laptop', width: 1024, height: 768 },
  { name: 'desktop', width: 1440, height: 900 },
] as const;

const PUBLIC_ROUTES = ['/', '/login', '/setup'] as const;

for (const vp of VIEWPORTS) {
  test.describe(`responsive & health (${vp.name} ${vp.width}x${vp.height})`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    for (const route of PUBLIC_ROUTES) {
      test(`${route} has zero runtime errors and no horizontal overflow`, async ({ page }) => {
        const pageErrors: string[] = [];
        page.on('pageerror', (err) => pageErrors.push(err.message));

        await page.goto(route, { waitUntil: 'domcontentloaded' });
        const header = page.locator('header[data-print-hide]').first();
        await expect(header).toBeVisible();
        await expect(page.locator('h1, h2').first()).toBeVisible();
        await page.waitForTimeout(300);

        const metrics = await page.evaluate(() => {
          const docOverflow = document.documentElement.scrollWidth - window.innerWidth;
          const hdr = document.querySelector('header[data-print-hide]');
          const hdrOverflow = hdr ? hdr.scrollWidth - hdr.clientWidth : 0;
          const clippedControls: string[] = [];
          if (hdr) {
            const controls = hdr.querySelectorAll('a, button');
            for (const el of controls) {
              const style = window.getComputedStyle(el);
              if (style.display === 'none' || style.visibility === 'hidden') continue;
              const rect = el.getBoundingClientRect();
              if (rect.width === 0 || rect.height === 0) continue;
              if (rect.right > window.innerWidth + 1) {
                clippedControls.push(
                  `${el.textContent?.trim() || el.getAttribute('aria-label') || el.tagName}@${Math.round(rect.right)}`,
                );
              }
            }
          }
          return { docOverflow, hdrOverflow, clippedControls };
        });

        expect(pageErrors, `Uncaught page errors on ${route}: ${pageErrors.join(' | ')}`).toEqual([]);
        expect(metrics.docOverflow, `Page horizontal overflow on ${route} (${vp.width}px)`).toBeLessThanOrEqual(1);
        expect(metrics.hdrOverflow, `Header horizontal overflow on ${route} (${vp.width}px)`).toBeLessThanOrEqual(1);
        expect(metrics.clippedControls, `Clipped header controls on ${route} (${vp.width}px)`).toEqual([]);
      });
    }
  });
}

test('theme toggle switches cleanly between Light and Dark Mode without overflow', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const toDarkBtn = page.locator('header[data-print-hide] button[aria-label*="โหมดมืด"]');
  await expect(toDarkBtn).toBeVisible();
  await toDarkBtn.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  const overflowDark = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflowDark).toBeLessThanOrEqual(1);

  const toLightBtn = page.locator('header[data-print-hide] button[aria-label*="โหมดสว่าง"]');
  await toLightBtn.click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
});

test('mobile hamburger toggles cleanly on phone and stays hidden on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const openBtn = page.locator('header[data-print-hide] button[aria-label="เปิดเมนู"]');
  await expect(openBtn).toBeVisible();
  await openBtn.click();
  await expect(page.locator('nav[aria-label="เมนูมือถือ"]')).toBeVisible();

  const closeBtn = page.locator('header[data-print-hide] button[aria-label="ปิดเมนู"]');
  await closeBtn.click();
  await expect(page.locator('nav[aria-label="เมนูมือถือ"]')).toBeHidden();

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(openBtn).toBeHidden();
});
