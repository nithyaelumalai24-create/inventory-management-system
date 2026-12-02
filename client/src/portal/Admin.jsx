import { useState } from 'react';
import { MovementTable } from './History.jsx';
import {
  Field, Form, Link, Loadable, Page, Pager, StockBadge, Table,
  api, dateOnly, dateTime, metres, rupees, useApi, useDebounced,
} from './lib.jsx';

export function Dashboard({ base }) {
  const state = useApi('/dashboard');
  return (
    <Page title="Dashboard" actions={<button type="button" className="button secondary" onClick={state.reload}>Refresh</button>}>
      <Loadable state={state}>
        {(data) => (
          <>
            {data.lowStockCount > 0 && (
              <p className="notice warn" role="status">
                {data.lowStockCount} product(s) are below minimum stock. <Link to={`${base}/inventory?level=low`}>Review them</Link>
              </p>
            )}
            <div className="stats">
              <div><span>Active products</span><strong>{data.totalProducts}</strong></div>
              <div><span>Available rolls</span><strong>{data.totalRolls.toLocaleString('en-IN')}</strong></div>
              <div><span>Available length</span><strong>{metres(data.totalMetres)}</strong></div>
              <div><span>Inventory value at cost</span><strong>{rupees(data.inventoryValue)}</strong></div>
            </div>
            <h2>Lowest stock</h2>
            <Table
              rows={data.lowStock}
              empty="Every product is at or above its minimum."
              columns={[
                { label: 'Product', render: (p) => <><Link to={`${base}/product/${p._id}`}>{p.name}</Link><small>{p.sku}</small></> },
                { label: 'Rolls / minimum', num: true, render: (p) => `${p.availableRolls} / ${p.minRolls}` },
                { label: 'Length / minimum', num: true, render: (p) => `${metres(p.availableMetres)} / ${metres(p.minMetres)}` },
                { label: 'Status', render: (p) => <StockBadge product={p} /> },
              ]}
            />
            <h2>Recent stock movements</h2>
            <MovementTable base={base} rows={data.recentMovements} />
          </>
        )}
      </Loadable>
    </Page>
  );
}

// [key, label, input props]
const PRODUCT_FIELDS = [
  ['name', 'Product name'], ['sku', 'SKU'], ['category', 'Category / type', { list: 'categories' }],
  ['brand', 'Brand / manufacturer'],
  ['widthMm', 'Width (mm)', { type: 'number', min: 0.001 }],
  ['thicknessMicron', 'Thickness (micron)', { type: 'number', min: 0.001 }],
  ['standardRollMetres', 'Standard roll length (m)', { type: 'number', min: 0.001 }],
  ['purchasePrice', 'Purchase price per roll (₹)', { type: 'number', min: 0 }],
  ['sellingPrice', 'Selling price per roll (₹)', { type: 'number', min: 0 }],
  ['minRolls', 'Minimum rolls (0 = off)', { type: 'number', min: 0, step: 1 }],
  ['minMetres', 'Minimum length in m (0 = off)', { type: 'number', min: 0 }],
];

/** Generic add/edit form driven by a field list. */
function RecordForm({ title, fields, record, resource, onDone, onCancel, children }) {
  const [form, setForm] = useState(() => Object.fromEntries(fields.map(([key]) => [key, record?.[key] ?? ''])));
  const submit = async () => {
    await api(`/${resource}${record ? `/${record._id}` : ''}`, { method: record ? 'PUT' : 'POST', body: form });
    onDone();
  };
  return (
    <section className="panel">
      <h2>{title}</h2>
      <Form onSubmit={submit} submitLabel={record ? 'Save changes' : 'Add'} onCancel={onCancel}>
        {fields.map(([key, label, props = {}], index) => (
          <Field
            key={key} label={label} step={props.type === 'number' ? 'any' : undefined} {...props}
            required={props.required ?? (resource === 'products' || index === 0)}
            value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          />
        ))}
        {children}
      </Form>
    </section>
  );
}

export function Products({ base }) {
  const [filters, setFilters] = useState({ search: '', status: 'all', page: 1 });
  const search = useDebounced(filters.search);
  const state = useApi(`/products?${new URLSearchParams({ ...filters, search })}`);
  const [editing, setEditing] = useState(null); // null | 'new' | product
  const [error, setError] = useState('');
  const set = (change) => setFilters((f) => ({ ...f, page: 1, ...change }));

  const toggle = async (product) => {
    if (product.active && !window.confirm(`Deactivate ${product.sku}? It will no longer accept new stock.`)) return;
    setError('');
    try {
      await api(`/products/${product._id}/active`, { method: 'PATCH', body: { active: !product.active } });
      state.reload();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <Page title="Products" actions={<button type="button" className="button" onClick={() => setEditing('new')}>Add product</button>}>
      {editing && (
        <RecordForm
          key={editing._id || 'new'}
          title={editing === 'new' ? 'New product' : `Edit ${editing.sku}`}
          fields={PRODUCT_FIELDS} resource="products"
          record={editing === 'new' ? null : editing}
          onCancel={() => setEditing(null)}
          onDone={() => { setEditing(null); state.reload(); }}
        >
          <datalist id="categories">{state.data?.categories.map((c) => <option key={c} value={c} />)}</datalist>
        </RecordForm>
      )}
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="filters">
        <label>Search<input type="search" placeholder="Product name or SKU" value={filters.search} onChange={(e) => set({ search: e.target.value })} /></label>
        <label>Status
          <select value={filters.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="all">All</option><option value="active">Active</option><option value="inactive">Inactive</option>
          </select>
        </label>
      </div>
      <Loadable state={state}>
        {(data) => (
          <>
            <Table
              rows={data.items}
              empty="No products match."
              columns={[
                { label: 'Product', render: (p) => <><Link to={`${base}/product/${p._id}`}>{p.name}</Link><small>{p.sku}, {p.brand}</small></> },
                { label: 'Size', render: (p) => `${p.widthMm} mm × ${p.standardRollMetres} m` },
                { label: 'Buy / sell', num: true, render: (p) => `${rupees(p.purchasePrice)} / ${rupees(p.sellingPrice)}` },
                { label: 'Status', render: (p) => <StockBadge product={p} /> },
                {
                  label: 'Actions',
                  render: (p) => (
                    <div className="row-actions">
                      <button type="button" className="link" onClick={() => { setEditing(p); window.scrollTo(0, 0); }}>Edit</button>
                      <button type="button" className="link" onClick={() => toggle(p)}>{p.active ? 'Deactivate' : 'Reactivate'}</button>
                    </div>
                  ),
                },
              ]}
            />
            <Pager {...data} onChange={(page) => set({ page })} />
          </>
        )}
      </Loadable>
    </Page>
  );
}

const VENDOR_FIELDS = [
  ['name', 'Vendor name'], ['contactPerson', 'Contact person'], ['phone', 'Phone', { type: 'tel' }],
  ['email', 'Email', { type: 'email' }], ['address', 'Address'], ['gstin', 'GSTIN', { maxLength: 15 }],
];

export function Vendors({ base }) {
  const state = useApi('/vendors');
  const [editing, setEditing] = useState(null);
  return (
    <Page title="Vendors" actions={<button type="button" className="button" onClick={() => setEditing('new')}>Add vendor</button>}>
      {editing && (
        <RecordForm
          key={editing._id || 'new'}
          title={editing === 'new' ? 'New vendor' : `Edit ${editing.name}`}
          fields={VENDOR_FIELDS} resource="vendors"
          record={editing === 'new' ? null : editing}
          onCancel={() => setEditing(null)}
          onDone={() => { setEditing(null); state.reload(); }}
        />
      )}
      <Loadable state={state}>
        {(vendors) => (
          <Table
            rows={vendors}
            empty="No vendors yet. Add one before receiving stock."
            columns={[
              { label: 'Vendor', render: (v) => <Link to={`${base}/vendor/${v._id}`}>{v.name}</Link> },
              { label: 'Contact', render: (v) => <>{v.contactPerson}<small>{v.phone}</small></> },
              { label: 'Email', render: (v) => v.email },
              { label: 'Actions', render: (v) => <button type="button" className="link" onClick={() => { setEditing(v); window.scrollTo(0, 0); }}>Edit</button> },
            ]}
          />
        )}
      </Loadable>
    </Page>
  );
}

export function VendorDetail({ base, id }) {
  const state = useApi(`/vendors/${id}/history`);
  const product = (p) => <><Link to={`${base}/product/${p?._id}`}>{p?.name}</Link><small>{p?.sku}</small></>;
  return (
    <Loadable state={state}>
      {({ vendor, products, purchases }) => (
        <Page title={vendor.name}>
          <p className="muted">{[vendor.contactPerson, vendor.phone, vendor.email, vendor.address].filter(Boolean).join(', ')}</p>
          <h2>Products supplied</h2>
          <Table
            rows={products} keyOf={(r) => r.product?._id} empty="Nothing purchased from this vendor yet."
            columns={[
              { label: 'Product', render: (r) => product(r.product) },
              { label: 'Rolls', num: true, render: (r) => r.rolls },
              { label: 'Length', num: true, render: (r) => metres(r.metres) },
              { label: 'Spend', num: true, render: (r) => rupees(r.amount) },
            ]}
          />
          <h2>Purchase history</h2>
          <Table
            rows={purchases}
            columns={[
              { label: 'Date', render: (r) => dateOnly(r.purchaseDate) },
              { label: 'Invoice', render: (r) => r.invoiceNumber },
              { label: 'Product', render: (r) => product(r.product) },
              { label: 'Rolls × length', num: true, render: (r) => `${r.rollCount} × ${metres(r.lengthPerRollMetres)}` },
              { label: 'Amount', num: true, render: (r) => rupees(r.amount) },
            ]}
          />
        </Page>
      )}
    </Loadable>
  );
}

export function Enquiries() {
  const state = useApi('/enquiries');
  return (
    <Page title="Website enquiries">
      <Loadable state={state}>
        {(rows) => (
          <Table
            rows={rows} empty="No enquiries yet."
            columns={[
              { label: 'Received', render: (e) => dateTime(e.createdAt) },
              { label: 'From', render: (e) => <>{e.name}<small>{e.company}</small></> },
              { label: 'Contact', render: (e) => <><a href={`mailto:${e.email}`}>{e.email}</a><small>{e.phone}</small></> },
              { label: 'Message', render: (e) => e.message },
            ]}
          />
        )}
      </Loadable>
    </Page>
  );
}
