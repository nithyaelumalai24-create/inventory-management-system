import { useState } from 'react';
import {
  Badge, Link, Loadable, Page, Pager, Table, dateTime, metres, useApi, useDebounced,
} from './lib.jsx';

const TYPES = {
  receipt: ['Received', 'good'], cut: ['Cut', 'neutral'], adjustment: ['Adjusted', 'warn'],
  damage: ['Damaged', 'bad'], restore: ['Restored', 'good'],
};

export function MovementTable({ base, rows }) {
  return (
    <Table
      rows={rows}
      empty="No stock movements match."
      columns={[
        { label: 'Date and time', render: (m) => dateTime(m.createdAt) },
        { label: 'Type', render: (m) => <Badge tone={TYPES[m.type][1]}>{TYPES[m.type][0]}</Badge> },
        { label: 'Product', render: (m) => <><Link to={`${base}/product/${m.product?._id}`}>{m.product?.name}</Link><small>{m.product?.sku}</small></> },
        { label: 'Roll', render: (m) => <>{m.roll?.code}<small>{m.vendor?.name}</small></> },
        { label: 'Change', num: true, render: (m) => `${m.changeMetres > 0 ? '+' : ''}${metres(m.changeMetres)}` },
        { label: 'On roll after', num: true, render: (m) => metres(m.balanceMetres) },
        { label: 'Details', render: (m) => <>{m.person}<small>{[m.reference, m.note].filter(Boolean).join(', ')}</small></> },
      ]}
    />
  );
}

export function History({ base }) {
  const [filters, setFilters] = useState({ type: '', search: '', from: '', to: '', page: 1 });
  const search = useDebounced(filters.search);
  const state = useApi(`/movements?${new URLSearchParams({ ...filters, search })}`);
  const set = (change) => setFilters((f) => ({ ...f, page: 1, ...change }));
  const bind = (key) => ({ value: filters[key], onChange: (e) => set({ [key]: e.target.value }) });

  return (
    <Page title="Stock history">
      <div className="filters">
        <label>Show
          <select {...bind('type')}>
            <option value="">All movements</option>
            <option value="received">Stock received</option>
            <option value="consumed">Stock consumed</option>
            <option value="adjustments">Adjustments and damage</option>
          </select>
        </label>
        <label>Search<input type="search" placeholder="Product, SKU or roll ID" {...bind('search')} /></label>
        <label>From<input type="date" {...bind('from')} /></label>
        <label>To<input type="date" {...bind('to')} /></label>
      </div>
      <Loadable state={state}>
        {(data) => (
          <>
            <MovementTable base={base} rows={data.items} />
            <Pager {...data} onChange={(page) => set({ page })} />
          </>
        )}
      </Loadable>
    </Page>
  );
}
