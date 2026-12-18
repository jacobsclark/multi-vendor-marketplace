import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAsync } from '../useAsync';
import { ErrorMessage, Loading } from '../components/Status';

export function SellersPage() {
  const { data, error, loading } = useAsync(() => api.listSellers(), []);
  return (
    <section>
      <h1>Sellers</h1>
      {loading && <Loading />}
      {error && <ErrorMessage error={error} />}
      {data && (
        <ul className="seller-list" data-testid="seller-list">
          {data.map((s) => (
            <li key={s.id} className="card seller-card" data-testid="seller-card">
              <Link to={`/sellers/${s.slug}`} data-testid="seller-link">
                <h3>{s.name}</h3>
              </Link>
              <p className="muted small">{s.description}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
