import { expect, test } from '@playwright/test';

test('student1 logs in, creates a booking and sees it in the list', async ({ page }) => {
  // 1. log in (the middleware redirects /dashboard -> /login)
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel('Username').fill('student1');
  await page.getByLabel('Password').fill('pass1234');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  // 2. create a booking (a random future day so re-runs do not collide)
  const day = new Date(Date.now() + (10 + Math.floor(Math.random() * 300)) * 864e5);
  const date = day.toISOString().slice(0, 10);
  const purpose = `E2E booking ${Date.now()}`;

  const select = page.getByLabel('Study room');
  await expect(select.locator('option')).not.toHaveCount(1); // rooms loaded
  await select.selectOption({ label: 'Library Study Room 1' });
  await page.getByLabel('Date').fill(date);
  await page.getByLabel('Start time').fill('10:00');
  await page.getByLabel('End time').fill('11:00');
  await page.getByLabel('Purpose (optional)').fill(purpose);
  await page.getByRole('button', { name: 'Book room' }).click();

  // 3. it appears in "My bookings" and is saved (not just optimistic)
  const item = page.getByTestId('booking-item').filter({ hasText: purpose });
  await expect(item).toBeVisible();
  await expect(item).toContainText('pending');

  // 4. same slot again -> 409 message from the API shown next to the form
  await page.getByLabel('Purpose (optional)').fill('duplicate');
  await page.getByRole('button', { name: 'Book room' }).click();
  const form = page.getByRole('form', { name: 'Create booking' });
  await expect(form.getByRole('alert')).toContainText('Time slot overlaps another booking');
  await expect(page.getByTestId('booking-item').filter({ hasText: 'duplicate' })).toHaveCount(0); // rolled back
});
