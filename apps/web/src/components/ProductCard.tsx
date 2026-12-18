import { Link } from 'react-router-dom';
import type { Product } from '@marketplace/shared';
import { formatCents } from '../format';
import { AddToCartButton } from './AddToCartButton';
import { ProductImage } from './ProductImage';

export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="card product-card" data-testid="product-card" data-product-id={product.id}>
      <Link to={`/products/${product.id}`} className="product-card-link" data-testid="product-link">
        <ProductImage product={product} />
        <h3 className="product-title" data-testid="product-title">
          {product.title}
        </h3>
      </Link>
      <p className="muted small" data-testid="product-seller">
        {product.sellerName}
      </p>
      <div className="product-meta">
        <span className="price" data-testid="product-price">
          {formatCents(product.priceCents)}
        </span>
        {product.stock <= 0 && (
          <span className="badge badge-out" data-testid="out-of-stock-badge">
            Out of stock
          </span>
        )}
      </div>
      <AddToCartButton product={product} />
    </article>
  );
}
