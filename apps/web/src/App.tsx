import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { useCart } from './cart';
import { HomePage } from './pages/HomePage';
import { ProductPage } from './pages/ProductPage';
import { SellersPage } from './pages/SellersPage';
import { SellerPage } from './pages/SellerPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderPage } from './pages/OrderPage';
import { AdminOrdersPage } from './pages/AdminOrdersPage';
import { NotFoundPage } from './pages/NotFoundPage';

export function App() {
  const { itemCount } = useCart();
  return (
    <div className="layout">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand" data-testid="nav-home">
            Marketplace
          </Link>
          <nav className="nav">
            <NavLink to="/" end data-testid="nav-products">
              Products
            </NavLink>
            <NavLink to="/sellers" data-testid="nav-sellers">
              Sellers
            </NavLink>
            <NavLink to="/admin/orders" data-testid="nav-admin-orders">
              Admin
            </NavLink>
            <NavLink to="/cart" className="cart-link" data-testid="nav-cart">
              Cart <span className="badge" data-testid="cart-count">{itemCount}</span>
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="container main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products/:id" element={<ProductPage />} />
          <Route path="/sellers" element={<SellersPage />} />
          <Route path="/sellers/:slug" element={<SellerPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders/:id" element={<OrderPage />} />
          <Route path="/admin/orders" element={<AdminOrdersPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <footer className="site-footer container">Starter marketplace &middot; test data only</footer>
    </div>
  );
}
