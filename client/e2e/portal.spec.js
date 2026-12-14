import { test, expect } from '@playwright/test';

test.describe('University Assignment Portal E2E Flows', () => {
  test('Flow 1: Student signs in, views dashboard, and navigates to enrolled course CS301', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: /^student$/i }).click();
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(/welcome, student 01/i)).toBeVisible();

    // Toggle dark mode and verify html class updates
    await page.getByRole('button', { name: /switch to dark mode/i }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.getByRole('button', { name: /switch to light mode/i }).click();

    await page.getByRole('link', { name: /^courses$/i }).click();
    await expect(page).toHaveURL(/\/courses/);
    await expect(page.getByText('CS301')).toBeVisible();
    await page.getByText('Software Engineering & Architecture').click();
    await expect(page.getByText('SRS & System Architecture Specification')).toBeVisible();
  });

  test('Flow 2 & 3: Teacher creates assignment -> Student submits PDF -> Teacher grades & publishes -> Student views score', async ({
    page,
  }) => {
    const uniqueTitle = `E2E Architecture Lab ${Date.now()}`;

    // 1. Teacher creates & publishes assignment
    await page.goto('/login');
    await page.getByRole('button', { name: /^teacher$/i }).click();
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole('link', { name: /^courses$/i }).click();
    await page.getByText('Software Engineering & Architecture').click();
    await page.getByRole('link', { name: /new assignment/i }).click();

    await page.getByLabel(/assignment title/i).fill(uniqueTitle);
    await page.getByRole('button', { name: /save assignment/i }).click();
    await expect(page.getByRole('heading', { name: uniqueTitle })).toBeVisible();

    const assignmentUrl = page.url();
    await page.getByRole('button', { name: /sign out/i }).click();

    // 2. Student submits a valid PDF file
    await page.getByRole('button', { name: /^student$/i }).click();
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto(assignmentUrl);
    await expect(page.getByRole('heading', { name: uniqueTitle })).toBeVisible();

    const pdfPayload = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8');
    await page.locator('input[type="file"]').setInputFiles({
      name: 'e2e_report.pdf',
      mimeType: 'application/pdf',
      buffer: pdfPayload,
    });
    await page.getByLabel(/submission notes/i).fill('E2E automated submission');
    await page.getByRole('button', { name: /submit assignment/i }).click();

    await expect(page.getByText(/submission confirmed/i)).toBeVisible();
    await page.getByRole('button', { name: /sign out/i }).click();

    // 3. Teacher grades & publishes the submission
    await page.getByRole('button', { name: /^teacher$/i }).click();
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto(`${assignmentUrl}/submissions`);
    const studentRow = page.locator('tr', { hasText: 'Student 01' });
    await studentRow.getByRole('button', { name: /^grade$/i }).click();

    await page.getByLabel(/raw marks/i).fill('95');
    await page.getByLabel(/written feedback/i).fill('Excellent E2E architecture submission.');
    await page.getByRole('button', { name: /save grade/i }).click();
    await expect(studentRow.getByText(/95 \/ 100/)).toBeVisible();

    await page.getByRole('button', { name: /sign out/i }).click();

    // 4. Student sees published grade & feedback
    await page.getByRole('button', { name: /^student$/i }).click();
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto(assignmentUrl);
    await expect(page.getByText('95 / 100')).toBeVisible();
    await expect(page.getByText('Excellent E2E architecture submission.')).toBeVisible();
  });
});
