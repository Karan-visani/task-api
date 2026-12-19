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
  await page.reload();
  await expect(page.getByRole('button', { name: 'Logout' })).toBeVisible();
});

test('invalid credentials show an authentication error', async ({ page }) => {
  await page.goto('/login');

  await page.getByLabel('Email').fill('unknown-user@example.com');
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Login' }).click();

  await expect(page.getByText('Invalid email or password')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test('expired sessions redirect to login and display a session message', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/me', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({
        success: false,
        message: 'Invalid or expired token',
      }),
    }),
  );

  await page.goto('/dashboard');

  await expect(
    page.getByText('Session expired. Please login again.'),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/login(?:\?session=expired)?$/);
});
