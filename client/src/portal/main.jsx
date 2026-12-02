// Entry point for both portals. /employee and /admin are separate entry URLs; no login by design.
import { createRoot } from 'react-dom/client';
import { Dashboard, Enquiries, Products, VendorDetail, Vendors } from './Admin.jsx';
import { History } from './History.jsx';
import { Inventory, ProductDetail } from './Inventory.jsx';
import { BackButton, Link, Page, useLocation } from './lib.jsx';
import { Cut, Receive } from './StockForms.jsx';

const SHARED = [['inventory', 'Inventory'], ['receive', 'Add stock'], ['cut', 'Cut tape'], ['history', 'History']];
const ADMIN = [['dashboard', 'Dashboard'], ...SHARED, ['products', 'Products'], ['vendors', 'Vendors'], ['enquiries', 'Enquiries']];

function App() {
  const { path, search } = useLocation();
  const [, portal, view, id] = path.split('/');
  const isAdmin = portal === 'admin';
  const base = isAdmin ? '/admin' : '/employee';
  const links = isAdmin ? ADMIN : SHARED;
  const current = view || links[0][0];
  const props = { base, isAdmin, id, query: new URLSearchParams(search) };

  const views = {
    inventory: Inventory, receive: Receive, cut: Cut, history: History,
    product: id && ProductDetail,
    ...(isAdmin && { dashboard: Dashboard, products: Products, vendors: Vendors, vendor: id && VendorDetail, enquiries: Enquiries }),
  };
  const View = views[current];
  const section = { product: 'inventory', vendor: 'vendors' }[current] || current;

  return (
    <div className="portal">
      <aside className="sidebar">
        <a className="brand" href="/">Motobond Industries</a>
        <p>{isAdmin ? 'Admin portal' : 'Employee portal'}</p>
        <nav aria-label="Portal">
          {links.map(([key, label]) => (
            <Link key={key} to={`${base}/${key}`} aria-current={section === key ? 'page' : undefined}>{label}</Link>
          ))}
        </nav>
        <a className="site-link" href="/">Company website</a>
      </aside>
      <main className="content">
        <div className="backbar"><BackButton /></div>
        {/* key resets page state when the URL changes */}
        {View ? <View key={path + search} {...props} /> : (
          <Page title="Page not found"><p><Link to={base}>Go to the portal home page</Link></p></Page>
        )}
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
