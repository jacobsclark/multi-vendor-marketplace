# Web test ids

Stable `data-testid` values in `apps/web`. Elements marked "repeated" appear once per item; extra `data-*` attributes are noted where useful.

## Layout (every page)
| testid | element |
|---|---|
| `nav-home` | brand link to `/` |
| `nav-products` | nav link to `/` |
| `nav-sellers` | nav link to `/sellers` |
| `nav-admin-orders` | nav link to `/admin/orders` |
| `nav-cart` | nav link to `/cart` |
| `cart-count` | header badge with total item quantity in the cart (text is a number) |
| `loading` | loading text |
| `error-message` | error alert (`role="alert"`) |

## Product grid (`/`, also used on `/sellers/:slug`)
| testid | element |
|---|---|
| `search-form` | search form |
| `search-input` | search text box (submit with Enter or `search-submit`) |
| `search-submit` | search button |
| `product-total` | "N products" count text |
| `product-grid` | grid container |
| `empty-products` | shown when no products match |
| `product-card` | repeated; has `data-product-id` |
| `product-link` | inside card; link to `/products/:id` |
| `product-title` | inside card / detail page |
| `product-seller` | seller name (card / detail page) |
| `product-price` | formatted USD price (card / detail page) |
| `out-of-stock-badge` | shown when stock is 0 (card / detail page) |
| `add-to-cart` | add-to-cart button (card / detail page); disabled and reads "Sold out" when stock is 0 |
| `add-to-cart-success` | "Added to cart" note after a successful add |
| `add-to-cart-error` | error note after a failed add (e.g. out of stock) |
| `pagination` | pagination nav (only when more than one page) |
| `pagination-prev` / `pagination-next` | page buttons |
| `pagination-status` | "Page X of Y" |

URL state: `/?search=foo&page=2`. Page size is 12.

## Product detail (`/products/:id`)
| testid | element |
|---|---|
| `product-detail` | wrapper; has `data-product-id` |
| `product-description` | description |
| `product-stock` | "N in stock" (hidden when out of stock) |
| `quantity-input` | quantity number input (1..stock) |
| plus `product-title`, `product-seller`, `product-price`, `out-of-stock-badge`, `add-to-cart`, `add-to-cart-success`, `add-to-cart-error` | |

## Sellers (`/sellers`, `/sellers/:slug`)
| testid | element |
|---|---|
| `seller-list` | list container |
| `seller-card` | repeated |
| `seller-link` | link to `/sellers/:slug` |
| `seller-page` | shop page wrapper |
| `seller-name` | shop page heading |
| plus the product grid ids | |

## Cart (`/cart`)
| testid | element |
|---|---|
| `cart-empty` | empty-cart message (also on `/checkout`) |
| `cart-line` | repeated; has `data-product-id` |
| `cart-line-title` | product link |
| `cart-line-quantity` | quantity number input; each change is sent to the API |
| `cart-line-total` | line total |
| `cart-line-remove` | remove button |
| `cart-subtotal` | subtotal |
| `checkout-link` | link to `/checkout` |

## Checkout (`/checkout`)
| testid | element |
|---|---|
| `checkout-form` | form |
| `checkout-email` | email input |
| `checkout-card-number` | card number input (empty by default) |
| `checkout-card-expiry` | expiry input (prefilled `12/30`) |
| `checkout-card-cvc` | CVC input (prefilled `123`) |
| `test-card-hint` | hint listing the approve and decline test cards (`TEST_CARDS`) |
| `checkout-error` | error wrapper; `data-error-code` is the API error code (`payment_declined`, `out_of_stock`, `cart_empty`, `validation_error`, ...) |
| `checkout-submit` | submit button ("Pay $X") |
| `checkout-summary` | order summary aside |
| `checkout-total` | total in the summary |

On success the app navigates to `/orders/:id`.

## Order confirmation (`/orders/:id`)
| testid | element |
|---|---|
| `order-page` | wrapper; has `data-order-id` |
| `order-id` | order id |
| `order-status` | status badge; `data-status` is the raw status (`paid`, `payment_failed`, `pending_payment`), text is a label ("Paid", ...) |
| `order-email` | email |
| `order-item` | repeated table row |
| `order-total` | total |

## Admin (`/admin/orders`)
| testid | element |
|---|---|
| `admin-orders-refresh` | refresh button |
| `admin-orders-table` | table |
| `admin-orders-empty` | shown when there are no orders |
| `admin-order-row` | repeated; has `data-order-id` |
| `admin-order-status` | status badge in a row; has `data-status` |

## Other
| testid | element |
|---|---|
| `not-found` | 404 page |

Cart id is stored in `localStorage` under `marketplace.cartId`.
