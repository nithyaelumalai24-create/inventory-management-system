import { useState } from 'react';
import {
  Field, Form, Link, Loadable, Page, ProductPicker, RollGauge, api, metres, savedName, useApi,
} from './lib.jsx';

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time

export function Receive({ base, query }) {
  const products = useApi('/products?limit=500');
  const vendors = useApi('/vendors');
  const blank = {
    productId: query.get('product') || '', vendorId: '', rollCount: '', lengthPerRoll: null, pricePerRoll: null, // null = not typed yet
    invoiceNumber: '', purchaseDate: today(), receivedBy: savedName.get(), notes: '',
  };
  const [form, setForm] = useState(blank);
  const [saved, setSaved] = useState(null);
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  return (
    <Page title="Add new stock">
      {saved && (
        <p className="notice success" role="status">
          Added {saved.rollCodes.length} roll(s): {saved.rollCodes[0]}{saved.rollCodes.length > 1 && ` to ${saved.rollCodes.at(-1)}`}.
          Label each roll with its ID. <Link to={`${base}/product/${saved.receipt.product}`}>View product</Link>
        </p>
      )}
      <Loadable state={products}>
        {({ items }) => {
          // Standard length and price pre-fill the form but stay editable.
          const choose = (productId) => {
            const p = items.find((item) => item._id === productId);
            setForm({ ...form, productId, lengthPerRoll: p?.standardRollMetres ?? null, pricePerRoll: p?.purchasePrice ?? null });
          };
          const chosen = items.find((p) => p._id === form.productId);
          // A product preselected from the URL has not been through choose() yet.
          const length = form.lengthPerRoll ?? chosen?.standardRollMetres ?? '';
          const price = form.pricePerRoll ?? chosen?.purchasePrice ?? '';
          const submit = async () => {
            setSaved(null);
            const result = await api('/receipts', { method: 'POST', body: { ...form, lengthPerRoll: length, pricePerRoll: price } });
            savedName.set(form.receivedBy);
            setSaved(result);
            setForm({ ...blank, productId: '', vendorId: form.vendorId });
          };
          return (
            <section className="panel">
              <Form onSubmit={submit} submitLabel="Add stock">
                <ProductPicker products={items} value={form.productId} onChange={choose} />
                <label>Vendor
                  <select required {...bind('vendorId')}>
                    <option value="">Select a vendor</option>
                    {(vendors.data || []).map((v) => <option key={v._id} value={v._id}>{v.name}</option>)}
                  </select>
                </label>
                <Field label="Number of rolls" type="number" min="1" max="500" step="1" required {...bind('rollCount')} />
                <Field label="Length per roll (m)" type="number" min="0.001" max="10000" step="0.001" required value={length} onChange={bind('lengthPerRoll').onChange} />
                <Field label="Purchase price per roll (₹)" type="number" min="0" step="0.01" required value={price} onChange={bind('pricePerRoll').onChange} />
                <Field label="Invoice number" required {...bind('invoiceNumber')} />
                <Field label="Purchase date" type="date" max={today()} required {...bind('purchaseDate')} />
                <Field label="Received by" {...bind('receivedBy')} />
                <Field label="Notes" wide {...bind('notes')} />
                {form.rollCount > 0 && length > 0 && <p className="wide muted">This adds {form.rollCount} roll(s), {metres(form.rollCount * length)} in total.</p>}
              </Form>
            </section>
          );
        }}
      </Loadable>
    </Page>
  );
}

export function Cut({ base, query }) {
  const products = useApi('/products?status=all&limit=500');
  const [productId, setProductId] = useState(query.get('product') || '');
  const [rollId, setRollId] = useState(query.get('roll') || '');
  const [form, setForm] = useState({ length: '', person: savedName.get(), reference: '', note: '' });
  const [done, setDone] = useState(null);
  const detail = useApi(productId ? `/products/${productId}` : null);
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  const available = detail.data?.rolls.filter((r) => r.status === 'available') ?? [];
  const roll = available.find((r) => r._id === rollId);
  const length = Number(form.length) || 0;
  // Display only. The server recalculates and enforces the rule.
  const left = roll ? Math.round((roll.remainingMetres - length) * 1000) / 1000 : 0;
  const tooLong = roll && left < 0;

  const submit = async () => {
    if (!roll) throw new Error('Select a roll.');
    if (tooLong) throw new Error(`Only ${metres(roll.remainingMetres)} is left on this roll.`);
    setDone(null);
    try {
      const result = await api(`/rolls/${roll._id}/cut`, { method: 'POST', body: form });
      savedName.set(form.person);
      setDone({ code: roll.code, remaining: result.roll.remainingMetres, cut: length });
      setForm({ ...form, length: '', note: '' });
    } finally {
      detail.reload(); // show the latest length even if someone else cut first
    }
  };

  return (
    <Page title="Cut tape">
      {done && (
        <p className="notice success" role="status">
          Cut {metres(done.cut)} from {done.code}. {done.remaining > 0 ? `Return the roll to the shelf with ${metres(done.remaining)} remaining.` : 'The roll is now used up.'}{' '}
          <Link to={`${base}/history`}>View history</Link>
        </p>
      )}
      <Loadable state={products}>
        {({ items }) => (
          <section className="panel">
            <Form onSubmit={submit} submitLabel="Record cut">
              <ProductPicker products={items} value={productId} onChange={(id) => { setProductId(id); setRollId(''); }} />
              <label className="wide">Roll
                <select required value={roll ? rollId : ''} onChange={(e) => setRollId(e.target.value)} disabled={!detail.data}>
                  <option value="">{detail.data && !available.length ? 'No rolls available' : 'Select a roll'}</option>
                  {available.map((r) => <option key={r._id} value={r._id}>{r.code} | {metres(r.remainingMetres)} left</option>)}
                </select>
              </label>
              {detail.error && <p className="notice error wide">{detail.error}</p>}
              <Field label="Cutting length (m)" type="number" min="0.001" step="0.001" max={roll?.remainingMetres} required {...bind('length')} />
              <Field label="Your name" required {...bind('person')} />
              <Field label="Job or order reference" {...bind('reference')} />
              <Field label="Note" {...bind('note')} />
              {roll && (
                <div className="wide preview" aria-live="polite">
                  <RollGauge remaining={roll.remainingMetres} original={roll.originalMetres} cut={Math.min(length, roll.remainingMetres)} />
                  <p className={tooLong ? 'bad' : undefined}>
                    {tooLong ? `Too long by ${metres(-left)}.` : <>Remaining after cut: <strong>{metres(left)}</strong></>}
                  </p>
                </div>
              )}
            </Form>
          </section>
        )}
      </Loadable>
    </Page>
  );
}
