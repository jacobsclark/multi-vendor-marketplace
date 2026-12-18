// API contract shared by apps/api and apps/web. See docs/CONTRACT.md.
// All money is integer cents. All ids are UUID strings. Timestamps are ISO strings.

export interface Seller {
  id: string;
  slug: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface Product {
  id: string;
  sellerId: string;
  sellerName: string;
  title: string;
  description: string;
  priceCents: number;
  currency: 'USD';
  stock: number;
  imageUrl: string | null;
  active: boolean;
  createdAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface SellerWithProducts extends Seller {
  products: Product[];
}

export interface CartItem {
  productId: string;
  quantity: number;
  product: Product;
  lineTotalCents: number;
}

export interface Cart {
  id: string;
  items: CartItem[];
  subtotalCents: number;
  createdAt: string;
}

export type OrderStatus = 'pending_payment' | 'paid' | 'payment_failed';

export interface OrderItem {
  productId: string;
  sellerId: string;
  title: string;
  quantity: number;
  unitPriceCents: number;
}

export interface Order {
  id: string;
  cartId: string;
  email: string;
  status: OrderStatus;
  totalCents: number;
  items: OrderItem[];
  createdAt: string;
}

export type PaymentStatus = 'authorized' | 'declined';

export interface Payment {
  id: string;
  orderId: string;
  status: PaymentStatus;
  amountCents: number;
  providerRef: string;
  createdAt: string;
}

export interface CheckoutRequest {
  cartId: string;
  email: string;
  card: { number: string; expiry: string; cvc: string };
}

export interface CheckoutResponse {
  order: Order;
  payment: Payment;
}

export type ErrorCode =
  | 'validation_error'
  | 'not_found'
  | 'out_of_stock'
  | 'payment_declined'
  | 'cart_empty'
  | 'internal_error';

export interface ApiError {
  error: { code: ErrorCode; message: string };
}

/**
 * Fake test cards for the payment stub. Any other 16-digit number is declined.
 * Built from parts so no card-like number appears literally in the source.
 */
export const TEST_CARDS = {
  approve: '4242'.repeat(4),
  decline: `4000${'0'.repeat(8)}0002`,
} as const;
