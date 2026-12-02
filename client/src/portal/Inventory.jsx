import { useState } from 'react';
import {
  Badge, Field, Form, Link, Loadable, Page, Pager, RollGauge, StockBadge, Table,
  api, dateOnly, metres, savedName, useApi, useDebounced,
} from './lib.jsx';

export function Inventory({ base, query }) {
  const [filters, setFilters] = useState({ search: '', category: '', level: query.get('level') || '', page: 1 });
  const search = useDebounced(filters.search);
  const params = new URLSearchParams({ status: 'all', max: 200, search, category: filters.category, level: filters.level, page: filters.page });
  const state = useApi(`/products?${params}`);
  const [categories, setCategories] = useState([]);
  if (state.data && state.data.categories.join() !== categories.join()) setCategories(state.data.categories);
  const set = (change) => setFilters((f) => ({ ...f, page: 1, ...change }));

  return (
    <Page title="Inventory">
      <div className="filters">
        <label>Search<input type="search" placeholder="Product name or SKU" value={filters.search} onChange={(e) => set({ search: e.target.value })} /></label>
        <label>Category
          <select value={filters.category} onChange={(e) => set({ category: e.target.value })}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Stock level
          <select value={filters.level} onChange={(e) => set({ level: e.target.value })}>
            <option value="">Any</option>
            <option value="low">Low stock</option>
            <option value="out">Out of stock</option>
          </select>
        </label>
      </div>
      <Loadable state={state}>
        {(data) => (
          <>
            <Table
              rows={data.items}
              empty="No products match these filters. Clear the search or choose another category."
              columns={[
                { label: 'Product', render: (p) => <><Link to={`${base}/product/${p._id}`}>{p.name}</Link><small>{p.sku}</small></> },
                { label: 'Category', render: (p) => p.category },
                { label: 'Rolls', num: true, render: (p) => p.availableRolls },
                { label: 'Total length', num: true, render: (p) => metres(p.availableMetres) },
                { label: 'Status', render: (p) => <StockBadge product={p} /> },
              ]}
            />
            <Pager {...data} onChange={(page) => set({ page })} />
          </>
        )}
      </Loadable>
    </Page>
  );
}

const ACTIONS = {
  adjust: { title: 'Adjust length', button: 'Save adjustment', done: 'Length adjusted.' },
  damage: { title: 'Mark as damaged', button: 'Mark damaged', done: 'Roll marked damaged and removed from stock.' },
  restore: { title: 'Restore to stock', button: 'Restore roll', done: 'Roll restored to stock.' },
};

function AdjustPanel({ action, roll, onDone, onCancel }) {
  const [form, setForm] = useState({ length: roll.remainingMetres, person: savedName.get(), note: '' });
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  const submit = async () => {
    const body = { person: form.person, note: form.note };
    if (action === 'adjust') await api(`/rolls/${roll._id}/adjust`, { method: 'POST', body: { ...body, length: form.length } });
    else await api(`/rolls/${roll._id}/damage`, { method: 'POST', body: { ...body, damaged: action === 'damage' } });
    savedName.set(form.person);
    onDone(ACTIONS[action].done);
  };
  return (
    <section className="panel">
      <h2>{ACTIONS[action].title}: {roll.code}</h2>
      <Form onSubmit={submit} submitLabel={ACTIONS[action].button} onCancel={onCancel}>
        {action === 'adjust' && <Field label="Actual remaining length (m)" type="number" min="0" max={roll.originalMetres} step="0.001" required {...bind('length')} />}
        <Field label="Your name" required {...bind('person')} />
        <Field label="Reason" required wide {...bind('note')} />
      </Form>
    </section>
  );
}

export function ProductDetail({ base, id, isAdmin }) {
  const state = useApi(`/products/${id}`);
  const [showUsed, setShowUsed] = useState(false);
  const [editing, setEditing] = useState(null); // { action, roll }
  const [message, setMessage] = useState('');

  return (
    <Loadable state={state}>
      {(product) => {
        const rolls = product.rolls.filter((r) => showUsed || r.status !== 'consumed');
        const choose = (action, roll) => { setMessage(''); setEditing({ action, roll }); };
        return (
          <Page
            title={product.name}
            actions={product.active && <Link className="button" to={`${base}/receive?product=${product._id}`}>Add stock</Link>}
          >
            <p className="muted">
              {product.sku}, {product.category}, {product.brand}, {product.widthMm} mm wide, {product.thicknessMicron} micron
            </p>
            <div className="stats">
              <div><span>Available rolls</span><strong>{product.availableRolls}</strong></div>
              <div><span>Available length</span><strong>{metres(product.availableMetres)}</strong></div>
              <div><span>Minimum level</span><strong>{product.minRolls} rolls / {metres(product.minMetres)}</strong></div>
              <div><span>Status</span><strong><StockBadge product={product} /></strong></div>
            </div>
            {message && <p className="notice success" role="status">{message}</p>}
            {editing && (
              <AdjustPanel
                key={`${editing.action}-${editing.roll._id}`}
                {...editing}
                onCancel={() => setEditing(null)}
                onDone={(text) => { setEditing(null); setMessage(text); state.reload(); }}
              />
            )}
            <div className="section-head">
              <h2>Rolls</h2>
              <label className="check"><input type="checkbox" checked={showUsed} onChange={(e) => setShowUsed(e.target.checked)} /> Show used-up rolls</label>
            </div>
            <Table
              rows={rolls}
              empty="No rolls in stock. Use Add stock to record a delivery."
              columns={[
                { label: 'Roll ID', render: (r) => <><strong>{r.code}</strong><small>{r.vendor?.name}, {dateOnly(r.createdAt)}</small></> },
                { label: 'Remaining', render: (r) => <><RollGauge remaining={r.remainingMetres} original={r.originalMetres} damaged={r.status === 'damaged'} /><small>{metres(r.remainingMetres)} of {metres(r.originalMetres)}</small></> },
                { label: 'Status', render: (r) => <Badge tone={{ available: 'good', damaged: 'bad' }[r.status]}>{r.status === 'consumed' ? 'Used up' : r.status === 'damaged' ? 'Damaged' : 'Available'}</Badge> },
                {
                  label: 'Actions',
                  render: (r) => (
                    <div className="row-actions">
                      {r.status === 'available' && <Link to={`${base}/cut?product=${product._id}&roll=${r._id}`}>Cut</Link>}
                      {isAdmin && r.status !== 'damaged' && <button type="button" className="link" onClick={() => choose('adjust', r)}>Adjust</button>}
                      {isAdmin && r.status === 'available' && <button type="button" className="link" onClick={() => choose('damage', r)}>Mark damaged</button>}
                      {isAdmin && r.status === 'damaged' && <button type="button" className="link" onClick={() => choose('restore', r)}>Restore</button>}
                    </div>
                  ),
                },
              ]}
            />
          </Page>
        );
      }}
    </Loadable>
  );
}
