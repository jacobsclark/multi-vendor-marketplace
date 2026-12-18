import { useParams } from 'react-router-dom';
import { api } from '../api';
import { useAsync } from '../useAsync';
import { ProductGrid } from '../components/ProductGrid';
import { ErrorMessage, Loading } from '../components/Status';

export function SellerPage() {
  const { slug = '' } = useParams();
  const { data, error, loading } = useAsync(() => api.getSeller(slug), [slug]);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorMessage error={error ?? 'Seller not found'} />;
  return (
    <section data-testid="seller-page">
      <h1 data-testid="seller-name">{data.name}</h1>
      <p className="muted">{data.description}</p>
      <ProductGrid products={data.products} />
    </section>
  );
}
