import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Cart } from '@marketplace/shared';
import { api, ApiError } from './api';

const STORAGE_KEY = 'marketplace.cartId';

interface CartContextValue {
  cart: Cart | null;
  itemCount: number;
  /** Sets the absolute quantity of a product (0 removes it). */
  setQuantity(productId: string, quantity: number): Promise<Cart>;
  /** Adds `quantity` to whatever is already in the cart. */
  addItem(productId: string, quantity?: number): Promise<Cart>;
  /** Re-reads the cart from the server (e.g. after checkout). */
  refresh(): Promise<Cart>;
  /** Returns the current cart id, creating a cart if needed. */
  ensureCartId(): Promise<string>;
}

const CartContext = createContext<CartContextValue | null>(null);

function isNotFound(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404 && err.code === 'not_found';
}

async function cartExists(id: string): Promise<boolean> {
  try {
    await api.getCart(id);
    return true;
  } catch (err) {
    if (isNotFound(err)) return false;
    throw err;
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const pending = useRef<Promise<Cart> | null>(null);

  const createCart = useCallback(async (): Promise<Cart> => {
    const fresh = await api.createCart();
    localStorage.setItem(STORAGE_KEY, fresh.id);
    setCart(fresh);
    return fresh;
  }, []);

  // Load the stored cart, or create one. De-duplicated so concurrent callers share one request.
  const load = useCallback((): Promise<Cart> => {
    if (pending.current) return pending.current;
    const p = (async () => {
      const id = localStorage.getItem(STORAGE_KEY);
      if (id) {
        try {
          const existing = await api.getCart(id);
          setCart(existing);
          return existing;
        } catch (err) {
          if (!isNotFound(err)) throw err;
        }
      }
      return createCart();
    })();
    pending.current = p;
    p.finally(() => {
      if (pending.current === p) pending.current = null;
    }).catch(() => {});
    return p;
  }, [createCart]);

  useEffect(() => {
    load().catch(() => {
      /* API unavailable; header just shows 0 */
    });
  }, [load]);

  const ensureCartId = useCallback(async () => {
    const id = localStorage.getItem(STORAGE_KEY);
    if (id && cart?.id === id) return id;
    return (await load()).id;
  }, [cart, load]);

  const setQuantity = useCallback(
    async (productId: string, quantity: number) => {
      const cartId = await ensureCartId();
      try {
        const updated = await api.setCartItem(cartId, productId, quantity);
        setCart(updated);
        return updated;
      } catch (err) {
        // Cart vanished (e.g. DB reseeded): start a new one and retry once.
        // A 404 here can mean the cart or the product is missing; check which.
        if (isNotFound(err) && !(await cartExists(cartId))) {
          const fresh = await createCart();
          const updated = await api.setCartItem(fresh.id, productId, quantity);
          setCart(updated);
          return updated;
        }
        throw err;
      }
    },
    [ensureCartId, createCart],
  );

  const addItem = useCallback(
    (productId: string, quantity = 1) => {
      const current = cart?.items.find((i) => i.productId === productId)?.quantity ?? 0;
      return setQuantity(productId, current + quantity);
    },
    [cart, setQuantity],
  );

  const itemCount = cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0;

  return (
    <CartContext.Provider value={{ cart, itemCount, setQuantity, addItem, refresh: load, ensureCartId }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
