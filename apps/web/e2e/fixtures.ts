import { test as base, expect } from '@playwright/test';

type AuthFixtures = {
  authenticatedPage: void;
};

export const test = base.extend<AuthFixtures>({
  authenticatedPage: async ({ page }, useFixture) => {
    await page.goto('/login');

    await page.getByLabel('Email').fill('newuser@example.com');
    await page.getByLabel('Password').fill('password123');

    await page.getByRole('button', { name: 'Login' }).click();

    await expect(page).toHaveURL(/\/dashboard$/);

    // Playwright fixture callback, not a React Hook.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    await useFixture();
  },
});

export { expect };
