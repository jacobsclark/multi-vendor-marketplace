import { expect, type Page } from '@playwright/test';

/** From the home page, open the first in-stock product and add it to the cart. Returns its title. */
export async function addFirstInStockProductToCart(page: Page): Promise<string> {
  await page.goto('/');
  const card = page.getByTestId('product-card').filter({ hasNot: page.getByTestId('out-of-stock-badge') }).first();
  await expect(card).toBeVisible();
  const title = (await card.getByTestId('product-title').innerText()).trim();
  await card.getByTestId('product-link').click();
  await expect(page.getByTestId('product-detail')).toBeVisible();
  await expect(page.getByTestId('product-detail').getByTestId('product-title')).toHaveText(title);
  await page.getByTestId('add-to-cart').click();
  await expect(page.getByTestId('add-to-cart-success')).toBeVisible();
  await expect(page.getByTestId('cart-count')).toHaveText('1');
  return title;
}

export async function goToCheckout(page: Page): Promise<void> {
  await page.getByTestId('nav-cart').click();
  await expect(page.getByTestId('cart-line')).toHaveCount(1);
  await page.getByTestId('checkout-link').click();
  await expect(page.getByTestId('checkout-form')).toBeVisible();
}

export async function fillCheckout(page: Page, email: string, cardNumber: string): Promise<void> {
  await page.getByTestId('checkout-email').fill(email);
  await page.getByTestId('checkout-card-number').fill(cardNumber);
  await page.getByTestId('checkout-card-expiry').fill('12/30');
  await page.getByTestId('checkout-card-cvc').fill('123');
  await page.getByTestId('checkout-submit').click();
}
