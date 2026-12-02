// Small shared toolkit: routing, API access and reusable UI.
import { useCallback, useEffect, useState } from 'react';

// Each in-app page records its step in the history entry, so Back knows whether there is an earlier page in the portal.
const stepOf = () => window.history.state?.step || 0;

export function navigate(to) {
  window.history.pushState({ step: stepOf() + 1 }, '', to);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo(0, 0);
}

/** Go to the previous portal page; from the first page, go back to where the visitor came from on this site, else the website home. */
export function goBack() {
  if (stepOf() > 0) { window.history.back(); return; }
  try {
    if (document.referrer && new URL(document.referrer).origin === window.location.origin) { window.history.back(); return; }
  } catch { /* unreadable referrer: fall through to home */ }
  window.location.assign('/');
}

export const BackButton = () => (
  <button type="button" className="back" onClick={goBack}>
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    Back
  </button>
);

export function useLocation() {
  const read = () => ({ path: window.location.pathname.replace(/\/+$/, ''), search: window.location.search });
  const [location, setLocation] = useState(read);
  useEffect(() => {
    const update = () => setLocation(read());
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);
  return location;
}

export function Link({ to, children, ...props }) {
  const onClick = (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    navigate(to);
  };
  return <a href={to} onClick={onClick} {...props}>{children}</a>;
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  const response = await fetch(`/api${path}`, {
    method,
    signal,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The request failed. Try again.');
  return data;
}

/** Load data for a URL; reload() fetches it again after a change. */
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: '', path: null });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((data) => setState({ data, error: '', path }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ data: null, error: error.message, path });
      });
    return () => controller.abort();
  }, [path, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = state.path === path;
  return { data: current ? state.data : null, error: current ? state.error : '', reload };
}

export function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export const metres = (value) => `${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 3 })} m`;
export const rupees = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
export const dateTime = (value) => new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
export const dateOnly = (value) => new Date(value).toLocaleDateString('en-IN', { dateStyle: 'medium' });

/** The person's name is remembered on this device so they type it once. */
export const savedName = {
  get() { try { return localStorage.getItem('mb-name') || ''; } catch { return ''; } },
  set(name) { try { localStorage.setItem('mb-name', name); } catch { /* storage unavailable */ } },
};

export function Page({ title, actions, children }) {
  useEffect(() => { document.title = `${title} | Motobond Industries`; }, [title]);
  return (
    <>
      <div className="page-head"><h1>{title}</h1><div className="actions">{actions}</div></div>
      {children}
    </>
  );
}

export function Loadable({ state, children }) {
  if (state.error) {
    return <div className="notice error" role="alert">{state.error} <button type="button" className="link" onClick={state.reload}>Retry</button></div>;
  }
  if (!state.data) return <p className="muted">Loading…</p>;
  return children(state.data);
}

export function Table({ columns, rows, empty = 'Nothing to show yet.', keyOf = (row) => row._id }) {
  if (!rows.length) return <p className="empty">{empty}</p>;
  return (
    <div className="table-scroll">
      <table>
        <thead><tr>{columns.map((c) => <th key={c.label} className={c.num ? 'num' : ''}>{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={keyOf(row)}>
              {columns.map((c) => <td key={c.label} data-label={c.label} className={c.num ? 'num' : ''}>{c.render(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ page, limit, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="pager">
      <span>{total} result{total === 1 ? '' : 's'}</span>
      <button type="button" className="button secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button type="button" className="button secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
    </div>
  );
}

export function Field({ label, wide, ...props }) {
  return <label className={wide ? 'wide' : undefined}>{label}<input {...props} /></label>;
}

/** Form wrapper that blocks double submission and shows server errors. */
export function Form({ onSubmit, submitLabel, children, onCancel }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="form" onSubmit={submit}>
      {children}
      {error && <p className="notice error wide" role="alert">{error}</p>}
      <div className="actions wide">
        <button className="button" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        {onCancel && <button type="button" className="button secondary" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export const Badge = ({ tone = 'neutral', children }) => <span className={`badge ${tone}`}>{children}</span>;

export function StockBadge({ product }) {
  if (!product.active) return <Badge>Inactive</Badge>;
  if (product.availableRolls === 0) return <Badge tone="bad">Out of stock</Badge>;
  if (product.lowStock) return <Badge tone="warn">Low stock</Badge>;
  return <Badge tone="good">In stock</Badge>;
}

/** Remaining length drawn as tape, to scale. `cut` previews the piece about to be removed. */
export function RollGauge({ remaining, original, cut = 0, damaged }) {
  const percent = (value) => `${Math.max(0, Math.min(100, (value / original) * 100))}%`;
  return (
    <div className={`gauge${damaged ? ' damaged' : ''}`} role="img" aria-label={`${remaining} of ${original} metres remaining`}>
      <span className="gauge-left" style={{ width: percent(remaining - cut) }} />
      <span className="gauge-cut" style={{ width: percent(cut) }} />
    </div>
  );
}

/** Search box plus select, usable with 200+ products. */
export function ProductPicker({ products, value, onChange }) {
  const [term, setTerm] = useState('');
  const needle = term.trim().toLowerCase();
  const matches = products.filter((p) => p._id === value || `${p.name} ${p.sku}`.toLowerCase().includes(needle));
  return (
    <>
      <label>Find product<input type="search" value={term} placeholder="Name or SKU" onChange={(e) => setTerm(e.target.value)} /></label>
      <label>Product ({matches.length})
        <select required value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Select a product</option>
          {matches.map((p) => <option key={p._id} value={p._id}>{p.sku} | {p.name}</option>)}
        </select>
      </label>
    </>
  );
}
