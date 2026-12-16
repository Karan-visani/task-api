import { test, expect } from '@playwright/test';

test('authenticated user can create a task', async ({ page }) => {
  await page.goto('/tasks');

  const taskTitle = `E2E Task ${Date.now()}`;

  await page.getByRole('button', { name: '+ Add Task' }).click();

  await page.getByLabel('Task title').fill(taskTitle);
  await page.getByLabel('Priority').selectOption('high');

  await page.getByRole('button', { name: 'Add Task' }).click();

  await expect(
    page.getByRole('heading', { name: taskTitle, exact: true }),
  ).toBeVisible();
});
