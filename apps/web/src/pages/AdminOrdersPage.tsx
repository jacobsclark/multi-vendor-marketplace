import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAsync } from '../useAsync';
import { formatCents, formatDate } from '../format';
import { ErrorMessage, Loading } from '../components/Status';
import { StatusBadge } from './OrderPage';

export function AdminOrdersPage() {
  const { data, error, loading, reload } = useAsync(() => api.listAdminOrders(50), []);
  return (
    <section>
      <div className="page-head">
        <h1>Recent orders</h1>
        <button type="button" className="btn" onClick={reload} data-testid="admin-orders-refresh">
          Refresh
        </button>
      </div>
      {loading && !data && <Loading />}
      {error && <ErrorMessage error={error} />}
      {data &&
        (data.length === 0 ? (
          <p className="muted" data-testid="admin-orders-empty">
            No orders yet.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table" data-testid="admin-orders-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Created</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th className="num">Items</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {data.map((o) => (
                  <tr key={o.id} data-testid="admin-order-row" data-order-id={o.id}>
                    <td>
                      <Link to={`/orders/${o.id}`}>
                        <code>{o.id.slice(0, 8)}</code>
                      </Link>
                    </td>
                    <td>{formatDate(o.createdAt)}</td>
                    <td>{o.email}</td>
                    <td>
                      <StatusBadge status={o.status} testId="admin-order-status" />
                    </td>
                    <td className="num">{o.items.reduce((n, i) => n + i.quantity, 0)}</td>
                    <td className="num">{formatCents(o.totalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
    </section>
  );
}
