import type { Product } from '@marketplace/shared';
import { ProductCard } from './ProductCard';

export function ProductGrid({ products }: { products: Product[] }) {
  if (products.length === 0) {
    return (
      <p className="muted" data-testid="empty-products">
        No products found.
      </p>
    );
  }
  return (
    <div className="grid" data-testid="product-grid">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
