import { test, expect } from '@playwright/test';

test('authenticated user can logout', async ({ page }) => {
  await page.goto('/dashboard');

  await expect(page.getByRole('button', { name: 'Logout' })).toBeVisible();

  await page.getByRole('button', { name: 'Logout' }).click();

  await expect(page).toHaveURL(/\/login$/);

  // Verify the user cannot access protected pages anymore
  await page.goto('/tasks');

  await expect(page).toHaveURL(/\/login$/);
});
