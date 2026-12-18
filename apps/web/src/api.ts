import type {
  Cart,
  CheckoutRequest,
  CheckoutResponse,
  ErrorCode,
  Order,
  Paginated,
  Product,
  Seller,
  SellerWithProducts,
} from '@marketplace/shared';

export class ApiError extends Error {
  constructor(
    public readonly code: ErrorCode | 'network_error',
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: init?.method ?? 'GET',
      headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError('network_error', 'Could not reach the server', 0);
  }
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (data as { error?: { code?: ErrorCode; message?: string } } | null)?.error;
    throw new ApiError(err?.code ?? 'internal_error', err?.message ?? `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

export interface ProductQuery {
  search?: string;
  sellerId?: string;
  page?: number;
  pageSize?: number;
}

export const api = {
  listProducts(q: ProductQuery = {}): Promise<Paginated<Product>> {
    const params = new URLSearchParams();
    if (q.search) params.set('search', q.search);
    if (q.sellerId) params.set('sellerId', q.sellerId);
    if (q.page) params.set('page', String(q.page));
    if (q.pageSize) params.set('pageSize', String(q.pageSize));
    const qs = params.toString();
    return request(`/products${qs ? `?${qs}` : ''}`);
  },
  getProduct: (id: string) => request<Product>(`/products/${encodeURIComponent(id)}`),
  listSellers: () => request<Seller[]>('/sellers'),
  getSeller: (slug: string) => request<SellerWithProducts>(`/sellers/${encodeURIComponent(slug)}`),
  createCart: () => request<Cart>('/carts', { method: 'POST' }),
  getCart: (id: string) => request<Cart>(`/carts/${encodeURIComponent(id)}`),
  setCartItem: (cartId: string, productId: string, quantity: number) =>
    request<Cart>(`/carts/${encodeURIComponent(cartId)}/items`, { method: 'PUT', body: { productId, quantity } }),
  checkout: (body: CheckoutRequest) => request<CheckoutResponse>('/checkout', { method: 'POST', body }),
  getOrder: (id: string) => request<Order>(`/orders/${encodeURIComponent(id)}`),
  listAdminOrders: (limit = 50) => request<Order[]>(`/admin/orders?limit=${limit}`),
};
