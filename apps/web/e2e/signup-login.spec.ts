import { test, expect } from '@playwright/test';

test('user can signup and then login', async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;
  const password = 'TestPassword123!';

  await page.goto('/signup');

  await page.getByLabel('Name').fill('E2E Test User');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);

  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);

  await page.getByRole('button', { name: 'Login' }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
});
