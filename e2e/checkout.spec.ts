import { expect, test } from '@playwright/test';
import { TEST_CARDS } from '@marketplace/shared';
import { addFirstInStockProductToCart, fillCheckout, goToCheckout } from './helpers';

test('browse, add to cart, pay with approved card, order page shows paid', async ({ page }) => {
  const title = await addFirstInStockProductToCart(page);
  await goToCheckout(page);
  await fillCheckout(page, 'e2e-buyer@example.test', TEST_CARDS.approve);

  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId('order-page')).toBeVisible();
  await expect(page.getByTestId('order-status')).toHaveAttribute('data-status', 'paid');
  await expect(page.getByTestId('order-email')).toHaveText('e2e-buyer@example.test');
  await expect(page.getByTestId('order-item')).toHaveCount(1);
  await expect(page.getByTestId('order-item')).toContainText(title);

  // Cart is emptied after a paid order.
  await expect(page.getByTestId('cart-count')).toHaveText('0');

  // The order shows up in the admin list.
  const orderId = (await page.getByTestId('order-id').innerText()).trim();
  await page.getByTestId('nav-admin-orders').click();
  await expect(page.locator(`[data-testid="admin-order-row"][data-order-id="${orderId}"]`)).toBeVisible();
});

test('declined card shows an error and stays on checkout', async ({ page }) => {
  await addFirstInStockProductToCart(page);
  await goToCheckout(page);
  await fillCheckout(page, 'e2e-declined@example.test', TEST_CARDS.decline);

  const err = page.getByTestId('checkout-error');
  await expect(err).toBeVisible();
  await expect(err).toHaveAttribute('data-error-code', 'payment_declined');
  await expect(err.getByTestId('error-message')).toContainText(/declined/i);
  await expect(page).toHaveURL(/\/checkout$/);
  // Cart is kept so the buyer can retry.
  await expect(page.getByTestId('cart-count')).toHaveText('1');
});
