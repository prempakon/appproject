import { expect, test } from '@playwright/test';
import { normalizeOrgKey } from '../../lib/internshipCsv';

const PROTECTED_ROUTES = ['/internships', '/profile', '/resume', '/applications', '/admin', '/advisor'] as const;

for (const route of PROTECTED_ROUTES) {
  test(`unauthenticated visit to ${route} redirects to /login`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator('header[data-print-hide]').first()).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
}

test('unauthenticated POST /api/notifications/email returns 401 with ADR-0003 error shape', async ({ request }) => {
  const res = await request.post('/api/notifications/email', {
    data: { toEmail: 'test@lru.ac.th', eventType: 'application_submitted', subject: 'x', message: 'y' },
  });
  expect(res.status()).toBe(401);
  const body = (await res.json()) as { error?: unknown; code?: unknown };
  expect(typeof body.error).toBe('string');
  expect(typeof body.code).toBe('string');
});

const STUDENT_EMAIL = process.env.E2E_STUDENT_EMAIL?.trim() || '';
const STUDENT_PASSWORD = process.env.E2E_STUDENT_PASSWORD?.trim() || '';

test.describe('authenticated student flows (requires E2E_STUDENT_EMAIL & E2E_STUDENT_PASSWORD)', () => {
  test.skip(!STUDENT_EMAIL || !STUDENT_PASSWORD, 'Set E2E_STUDENT_EMAIL and E2E_STUDENT_PASSWORD to run authenticated student E2E tests.');

  test.beforeEach(async ({ page }) => {
    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    await page.locator('input[type="email"]').fill(STUDENT_EMAIL);
    await page.locator('input[type="password"]').fill(STUDENT_PASSWORD);
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
  });

  test('student navbar has zero horizontal overflow at 360px, 1024px, and 1440px', async ({ page }) => {
    for (const width of [360, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/internships', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('header[data-print-hide]').first()).toBeVisible();
      await page.waitForTimeout(300);

      const overflow = await page.evaluate(() => ({
        doc: document.documentElement.scrollWidth - window.innerWidth,
        hdr: (() => {
          const h = document.querySelector('header[data-print-hide]');
          return h ? h.scrollWidth - h.clientWidth : 0;
        })(),
      }));
      expect(overflow.doc, `Page overflow at ${width}px`).toBeLessThanOrEqual(1);
      expect(overflow.hdr, `Header overflow at ${width}px`).toBeLessThanOrEqual(1);
    }
  });

  test('resume A4 preview stays pure white even in Dark Mode', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/resume', { waitUntil: 'domcontentloaded' });
    const sheet = page.locator('article.resume-sheet').first();
    await expect(sheet).toBeVisible();
    await page.locator('header[data-print-hide] button[aria-label*="โหมดมืด"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const bg = await sheet.evaluate((el) => window.getComputedStyle(el).backgroundColor);
    expect(bg).toBe('rgb(255, 255, 255)');
  });

  test('tier switch, bookmark persistence, and deleted org hiding work across F5', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/internships', { waitUntil: 'domcontentloaded' });
    const cards = page.locator('article');
    await expect(cards.first()).toBeVisible();

    await page.getByRole('button', { name: /ประกาศเปิดรับใหม่ \(Tier 2\)/ }).click();
    await page.getByRole('button', { name: /ฐานข้อมูลคณะฯ \(Tier 1\)/ }).click();

    const firstBookmark = cards.first().locator('button.btn-bookmark');
    await firstBookmark.click();
    await expect(firstBookmark).toHaveAttribute('data-saved', 'true');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(cards.first().locator('button.btn-bookmark')).toHaveAttribute('data-saved', 'true');

    const firstTitle = (await page.locator('article h2').first().innerText()).trim();
    const deletedKey = `1::${normalizeOrgKey(firstTitle)}`;
    await page.evaluate((key) => {
      window.localStorage.setItem('lru_intern_deleted_places_v1', JSON.stringify([key]));
    }, deletedKey);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('article h2').first()).not.toHaveText(firstTitle);
  });

  test('ActiveApplicationModal shows once per login session and resets on /login', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate((email) => {
      window.localStorage.setItem(
        'lru_intern_doc_apps_v2',
        JSON.stringify([
          {
            id: 'qa-app-round-1',
            studentEmail: email.toLowerCase(),
            studentName: 'นักศึกษา ทดสอบ',
            roundNumber: 1,
            organizationId: 'other-qa-org',
            organizationName: 'บริษัท ทดสอบ QA จำกัด',
            isSelfFound: false,
            major: 'วิทยาการคอมพิวเตอร์',
            track: 'ฝึกประสบการณ์วิชาชีพ (2–4 เดือน)',
            status: 'submitted',
            attachments: { certifiedConfirmed: true },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ]),
      );
      window.sessionStorage.removeItem('lru_intern_lock_modal_seen_v1');
    }, STUDENT_EMAIL);

    await page.goto('/internships', { waitUntil: 'domcontentloaded' });
    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible();
    await modal.getByRole('button', { name: 'ปิด เพื่อค้นดูที่อื่นต่อ' }).click();
    await expect(modal).toBeHidden();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400);
    await expect(modal).toBeHidden();

    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    expect(await page.evaluate(() => window.sessionStorage.getItem('lru_intern_lock_modal_seen_v1'))).toBeNull();
  });
});
