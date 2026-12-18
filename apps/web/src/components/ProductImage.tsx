import type { Product } from '@marketplace/shared';

/** Shows the product image if it is a local/relative URL; otherwise a placeholder (the app runs offline). */
export function ProductImage({ product, large = false }: { product: Product; large?: boolean }) {
  const cls = large ? 'product-image product-image-large' : 'product-image';
  const src = product.imageUrl;
  if (src && (src.startsWith('/') || src.startsWith('data:'))) {
    return <img className={cls} src={src} alt={product.title} />;
  }
  return (
    <div className={`${cls} placeholder`} aria-hidden="true">
      {product.title.slice(0, 1).toUpperCase()}
    </div>
  );
}
