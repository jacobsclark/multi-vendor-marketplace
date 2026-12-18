import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TEST_CARDS } from '@marketplace/shared';
import { ApiError, api } from '../api';
import { useCart } from '../cart';
import { formatCents } from '../format';
import { ErrorMessage, Loading } from '../components/Status';

function describeError(err: unknown): string {
  if (!(err instanceof ApiError)) return (err as Error).message;
  switch (err.code) {
    case 'payment_declined':
      return `Your card was declined. Try another card. (${err.message})`;
    case 'out_of_stock':
      return `Some items are no longer available in that quantity. ${err.message}`;
    case 'cart_empty':
      return 'Your cart is empty.';
    default:
      return err.message;
  }
}

export function CheckoutPage() {
  const { cart, ensureCartId, refresh } = useCart();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('12/30');
  const [cvc, setCvc] = useState('123');
  const [error, setError] = useState<{ code: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const cartId = await ensureCartId();
      const res = await api.checkout({
        cartId,
        email: email.trim(),
        card: { number: cardNumber.replace(/\s+/g, ''), expiry: expiry.trim(), cvc: cvc.trim() },
      });
      await refresh().catch(() => {});
      navigate(`/orders/${res.order.id}`);
    } catch (err) {
      setError({ code: err instanceof ApiError ? err.code : 'unknown', text: describeError(err) });
      // Stock or cart may have changed; show the latest state.
      await refresh().catch(() => {});
    } finally {
      setBusy(false);
    }
  }

  if (!cart) return <Loading />;

  return (
    <section className="checkout">
      <h1>Checkout</h1>
      {cart.items.length === 0 && !error ? (
        <p data-testid="cart-empty">
          Your cart is empty. <Link to="/">Browse products</Link>
        </p>
      ) : (
        <div className="checkout-layout">
          <form className="card form" onSubmit={onSubmit} data-testid="checkout-form">
            <label>
              Email
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                data-testid="checkout-email"
              />
            </label>
            <label>
              Card number
              <input
                type="text"
                inputMode="numeric"
                required
                autoComplete="off"
                placeholder="16-digit test card number"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                data-testid="checkout-card-number"
              />
            </label>
            <div className="form-row">
              <label>
                Expiry (MM/YY)
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                  data-testid="checkout-card-expiry"
                />
              </label>
              <label>
                CVC
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  autoComplete="off"
                  value={cvc}
                  onChange={(e) => setCvc(e.target.value)}
                  data-testid="checkout-card-cvc"
                />
              </label>
            </div>
            <p className="hint" data-testid="test-card-hint">
              Test cards: <code>{TEST_CARDS.approve}</code> is approved, <code>{TEST_CARDS.decline}</code> is declined.
              No real payment is made.
            </p>
            {error && (
              <div data-testid="checkout-error" data-error-code={error.code}>
                <ErrorMessage error={error.text} />
              </div>
            )}
            <button type="submit" className="btn btn-primary" disabled={busy || cart.items.length === 0} data-testid="checkout-submit">
              {busy ? 'Placing order…' : `Pay ${formatCents(cart.subtotalCents)}`}
            </button>
          </form>
          <aside className="card summary" data-testid="checkout-summary">
            <h2>Order summary</h2>
            <ul>
              {cart.items.map((i) => (
                <li key={i.productId}>
                  {i.quantity} × {i.product.title} <span className="price">{formatCents(i.lineTotalCents)}</span>
                </li>
              ))}
            </ul>
            <p>
              Total: <strong data-testid="checkout-total">{formatCents(cart.subtotalCents)}</strong>
            </p>
            <Link to="/cart">Edit cart</Link>
          </aside>
        </div>
      )}
    </section>
  );
}
