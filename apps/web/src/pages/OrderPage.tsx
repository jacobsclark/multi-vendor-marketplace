import { Link, useParams } from 'react-router-dom';
import type { OrderStatus } from '@marketplace/shared';
import { api } from '../api';
import { useAsync } from '../useAsync';
import { formatCents, formatDate } from '../format';
import { ErrorMessage, Loading } from '../components/Status';

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: 'Pending payment',
  paid: 'Paid',
  payment_failed: 'Payment failed',
};

export function StatusBadge({ status, testId }: { status: OrderStatus; testId: string }) {
  return (
    <span className={`badge status-${status}`} data-testid={testId} data-status={status}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function OrderPage() {
  const { id = '' } = useParams();
  const { data: order, error, loading } = useAsync(() => api.getOrder(id), [id]);
  if (loading) return <Loading />;
  if (error || !order) return <ErrorMessage error={error ?? 'Order not found'} />;
  return (
    <section className="order" data-testid="order-page" data-order-id={order.id}>
      <h1>{order.status === 'paid' ? 'Thank you for your order' : 'Order'}</h1>
      <p>
        Order <code data-testid="order-id">{order.id}</code> &middot; <StatusBadge status={order.status} testId="order-status" />
      </p>
      <p className="muted small">
        Placed {formatDate(order.createdAt)} &middot; Confirmation sent to <span data-testid="order-email">{order.email}</span>
      </p>
      <table className="table">
        <thead>
          <tr>
            <th>Item</th>
            <th className="num">Qty</th>
            <th className="num">Unit price</th>
            <th className="num">Total</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((i) => (
            <tr key={i.productId} data-testid="order-item">
              <td>{i.title}</td>
              <td className="num">{i.quantity}</td>
              <td className="num">{formatCents(i.unitPriceCents)}</td>
              <td className="num">{formatCents(i.unitPriceCents * i.quantity)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th colSpan={3}>Total</th>
            <td className="num" data-testid="order-total">
              {formatCents(order.totalCents)}
            </td>
          </tr>
        </tfoot>
      </table>
      <p>
        <Link to="/">Continue shopping</Link>
      </p>
    </section>
  );
}
