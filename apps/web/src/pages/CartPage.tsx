import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../cart';
import { formatCents } from '../format';
import { QuantityInput } from '../components/QuantityInput';
import { ErrorMessage, Loading } from '../components/Status';

export function CartPage() {
  const { cart, setQuantity } = useCart();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function change(productId: string, quantity: number) {
    setBusy(true);
    setError(null);
    try {
      await setQuantity(productId, quantity);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!cart) return <Loading />;

  return (
    <section>
      <h1>Your cart</h1>
      {error && <ErrorMessage error={error} />}
      {cart.items.length === 0 ? (
        <p data-testid="cart-empty">
          Your cart is empty. <Link to="/">Browse products</Link>
        </p>
      ) : (
        <>
          <ul className="cart-lines">
            {cart.items.map((item) => (
              <li key={item.productId} className="card cart-line" data-testid="cart-line" data-product-id={item.productId}>
                <div className="cart-line-main">
                  <Link to={`/products/${item.productId}`} data-testid="cart-line-title">
                    {item.product.title}
                  </Link>
                  <span className="muted small">
                    {formatCents(item.product.priceCents)} each &middot; {item.product.sellerName}
                  </span>
                </div>
                <QuantityInput
                  value={item.quantity}
                  max={Math.max(item.product.stock, item.quantity)}
                  onChange={(q) => q !== item.quantity && change(item.productId, q)}
                  disabled={busy}
                  testId="cart-line-quantity"
                  label={`Quantity of ${item.product.title}`}
                />
                <span className="price" data-testid="cart-line-total">
                  {formatCents(item.lineTotalCents)}
                </span>
                <button
                  type="button"
                  className="btn btn-link"
                  onClick={() => change(item.productId, 0)}
                  disabled={busy}
                  data-testid="cart-line-remove"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <div className="cart-summary">
            <p>
              Subtotal:{' '}
              <strong className="price" data-testid="cart-subtotal">
                {formatCents(cart.subtotalCents)}
              </strong>
            </p>
            <Link to="/checkout" className="btn btn-primary" data-testid="checkout-link">
              Proceed to checkout
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
