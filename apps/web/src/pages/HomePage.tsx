import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAsync } from '../useAsync';
import { ProductGrid } from '../components/ProductGrid';
import { Pagination } from '../components/Pagination';
import { ErrorMessage, Loading } from '../components/Status';

const PAGE_SIZE = 12;

export function HomePage() {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [draft, setDraft] = useState(search);

  useEffect(() => setDraft(search), [search]);

  const { data, error, loading } = useAsync(
    () => api.listProducts({ search: search || undefined, page, pageSize: PAGE_SIZE }),
    [search, page],
  );

  function update(next: { search?: string; page?: number }) {
    const p = new URLSearchParams();
    const s = next.search ?? search;
    const pg = next.page ?? page;
    if (s) p.set('search', s);
    if (pg > 1) p.set('page', String(pg));
    setParams(p);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    update({ search: draft.trim(), page: 1 });
  }

  return (
    <section>
      <div className="page-head">
        <h1>Products</h1>
        <form className="search" role="search" onSubmit={onSubmit} data-testid="search-form">
          <input
            type="search"
            placeholder="Search products"
            aria-label="Search products"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            data-testid="search-input"
          />
          <button type="submit" className="btn" data-testid="search-submit">
            Search
          </button>
        </form>
      </div>
      {error && <ErrorMessage error={error} />}
      {loading && !data && <Loading />}
      {data && (
        <>
          <p className="muted small" data-testid="product-total">
            {data.total} {data.total === 1 ? 'product' : 'products'}
            {search && <> matching “{search}”</>}
          </p>
          <ProductGrid products={data.items} />
          <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={(pg) => update({ page: pg })} />
        </>
      )}
    </section>
  );
}
