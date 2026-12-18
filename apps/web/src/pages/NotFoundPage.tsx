import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section data-testid="not-found">
      <h1>Page not found</h1>
      <p>
        <Link to="/">Back to products</Link>
      </p>
    </section>
  );
}
