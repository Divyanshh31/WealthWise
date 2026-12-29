import { test, expect } from '@playwright/test';

test('minimal landing page covers pillars, disclosure, scene switcher, and auth flows', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Know what you have left after bills\./i })).toBeVisible();
  await expect(page.locator('.pillar-item')).toHaveCount(4);

  // Scene switcher cycles with tabular counter update
  await expect(page.locator('.poster-controls')).toContainText('01 / 03');
  await page.getByRole('button', { name: 'Next finance example' }).click();
  await expect(page.locator('.poster-controls')).toContainText('02 / 03');

  // Launching soon & privacy disclosure expands cleanly
  const disclosure = page.locator('.launch-disclosure');
  await disclosure.locator('summary').scrollIntoViewIfNeeded();
  await disclosure.locator('summary').click();
  await expect(disclosure).toHaveAttribute('open', '');
  await expect(disclosure.getByText(/preparing for public release/i)).toBeVisible();

  // Auth navigation
  await page.getByRole('link', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.getByRole('link', { name: /Home/ }).click();
  await expect(page.getByRole('heading', { name: /Know what you have left after bills\./i })).toBeVisible();

  await page.getByRole('link', { name: 'Create account', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Create account', exact: true })).toBeVisible();
  await page.getByRole('link', { name: /Home/ }).click();

  // Demo workspace flow
  await page.getByRole('button', { name: 'Explore with sample data' }).click();
  await expect(page.locator('.hero')).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: 'WealthWise AI home' }).click();
  await expect(page.locator('.pillar-item')).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Open your dashboard' })).toBeVisible();
  await page.getByRole('button', { name: 'Open your dashboard' }).click();
  await expect(page.locator('.hero')).toBeVisible();

  // Mobile overflow check (390px)
  await page.getByRole('button', { name: 'WealthWise AI home' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
});
