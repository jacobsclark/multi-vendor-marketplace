import { expect, test } from '@playwright/test';

test('home page lists products with pagination', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('product-card').first()).toBeVisible();
  await expect(page.getByTestId('product-total')).toContainText('58 products');
  await expect(page.getByTestId('pagination')).toBeVisible();
  const firstPage = await page.getByTestId('product-title').allInnerTexts();
  await page.getByTestId('pagination-next').click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByTestId('product-title').first()).not.toHaveText(firstPage[0]!);
});

test('search narrows the product list', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('search-input').fill('Misty');
  await page.getByTestId('search-submit').click();
  await expect(page).toHaveURL(/search=Misty/);
  await expect(page.getByTestId('product-total')).toContainText('matching');
  const titles = await page.getByTestId('product-title').allInnerTexts();
  expect(titles.length).toBeGreaterThan(0);
  for (const t of titles) expect(t).toMatch(/misty/i);

  await page.getByTestId('search-input').fill('zzqq-no-such-product');
  await page.getByTestId('search-submit').click();
  await expect(page.getByTestId('product-total')).toContainText('0 products');
  await expect(page.getByTestId('product-card')).toHaveCount(0);
});

test('sellers page links to a seller with products', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('nav-sellers').click();
  await expect(page.getByTestId('seller-card')).toHaveCount(6);
  await page.getByTestId('seller-link').first().click();
  await expect(page.getByTestId('seller-page')).toBeVisible();
  await expect(page.getByTestId('product-card').first()).toBeVisible();
});
