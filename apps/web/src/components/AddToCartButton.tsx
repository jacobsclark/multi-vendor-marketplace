import { useState } from 'react';
import type { Product } from '@marketplace/shared';
import { useCart } from '../cart';

interface Props {
  product: Product;
  quantity?: number;
}

export function AddToCartButton({ product, quantity = 1 }: Props) {
  const { addItem } = useCart();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const soldOut = product.stock <= 0;

  async function onClick() {
    setBusy(true);
    setMessage(null);
    try {
      await addItem(product.id, quantity);
      setMessage({ ok: true, text: 'Added to cart' });
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="add-to-cart">
      <button
        type="button"
        className="btn btn-primary"
        onClick={onClick}
        disabled={busy || soldOut}
        data-testid="add-to-cart"
      >
        {soldOut ? 'Sold out' : busy ? 'Adding…' : 'Add to cart'}
      </button>
      {message && (
        <span
          className={message.ok ? 'note note-ok' : 'note note-error'}
          role={message.ok ? 'status' : 'alert'}
          data-testid={message.ok ? 'add-to-cart-success' : 'add-to-cart-error'}
        >
          {message.text}
        </span>
      )}
    </div>
  );
}
