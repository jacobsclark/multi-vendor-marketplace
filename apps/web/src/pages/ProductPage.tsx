import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api';
import { useAsync } from '../useAsync';
import { formatCents } from '../format';
import { AddToCartButton } from '../components/AddToCartButton';
import { ProductImage } from '../components/ProductImage';
import { QuantityInput } from '../components/QuantityInput';
import { ErrorMessage, Loading } from '../components/Status';

export function ProductPage() {
  const { id = '' } = useParams();
  const { data: product, error, loading } = useAsync(() => api.getProduct(id), [id]);
  const [qty, setQty] = useState(1);

  if (loading) return <Loading />;
  if (error || !product) return <ErrorMessage error={error ?? 'Product not found'} />;

  const soldOut = product.stock <= 0;
  return (
    <article className="product-detail" data-testid="product-detail" data-product-id={product.id}>
      <ProductImage product={product} large />
      <div className="product-info">
        <h1 data-testid="product-title">{product.title}</h1>
        <p className="muted">
          Sold by{' '}
<span data-testid="product-seller">{product.sellerName}</span>
        </p>
        <p className="price price-large" data-testid="product-price">
          {formatCents(product.priceCents)}
        </p>
        <p data-testid="product-description">{product.description}</p>
        {soldOut ? (
          <span className="badge badge-out" data-testid="out-of-stock-badge">
            Out of stock
          </span>
        ) : (
          <p className="muted small" data-testid="product-stock">
            {product.stock} in stock
          </p>
        )}
        <div className="buy-row">
          <label className="field-inline">
            Qty
            <QuantityInput value={qty} max={product.stock} onChange={setQty} disabled={soldOut} testId="quantity-input" />
          </label>
          <AddToCartButton product={product} quantity={qty} />
        </div>
      </div>
    </article>
  );
}
