import { Router } from 'express';
import { Movement, Product, Roll } from '../models.js';
import {
  MAX_ROLLS_PER_RECEIPT, RuleError, escapeRegex, parseLength,
} from '../lib/inventory.js';
import { number, objectId, pagination, route, text } from '../lib/http.js';
import { findMovements, presentMovement, presentRoll } from '../services/queries.js';
import { adjustRoll, cutRoll, receiveStock, setDamaged } from '../services/stock.js';

const router = Router();

const result = ({ roll, movement }) => ({
  roll: presentRoll(roll.toObject()),
  movement: presentMovement(movement.toObject()),
});

router.post('/receipts', route(async (req, res) => {
  const body = req.body || {};
  const purchaseDate = new Date(text(body.purchaseDate, 'Purchase date', { required: true }));
  if (Number.isNaN(purchaseDate.getTime())) throw new RuleError('Enter a valid purchase date.');
  if (purchaseDate.getTime() > Date.now() + 86_400_000) throw new RuleError('Purchase date cannot be in the future.');

  res.status(201).json(await receiveStock({
    productId: objectId(body.productId, 'product'),
    vendorId: objectId(body.vendorId, 'vendor'),
    rollCount: number(body.rollCount, 'Number of rolls', { min: 1, max: MAX_ROLLS_PER_RECEIPT, integer: true }),
    lengthPerRollMm: parseLength(body.lengthPerRoll, 'Length per roll'),
    pricePerRoll: number(body.pricePerRoll, 'Price per roll'),
    invoiceNumber: text(body.invoiceNumber, 'Invoice number', { required: true, max: 60 }),
    purchaseDate,
    receivedBy: text(body.receivedBy, 'Received by'),
    notes: text(body.notes, 'Notes', { max: 500 }),
  }));
}));

router.post('/rolls/:id/cut', route(async (req, res) => {
  const body = req.body || {};
  res.status(201).json(result(await cutRoll(
    objectId(req.params.id, 'roll'),
    parseLength(body.length, 'Cutting length'),
    {
      person: text(body.person, 'Your name', { required: true }),
      reference: text(body.reference, 'Job reference', { max: 60 }),
      note: text(body.note, 'Note', { max: 500 }),
    },
  )));
}));

const adjustmentMeta = (body) => ({
  person: text(body.person, 'Your name', { required: true }),
  note: text(body.note, 'Reason', { required: true, max: 500 }),
});

router.post('/rolls/:id/adjust', route(async (req, res) => {
  const body = req.body || {};
  res.status(201).json(result(await adjustRoll(
    objectId(req.params.id, 'roll'),
    parseLength(body.length, 'New length', { allowZero: true }),
    adjustmentMeta(body),
  )));
}));

router.post('/rolls/:id/damage', route(async (req, res) => {
  const body = req.body || {};
  if (typeof body.damaged !== 'boolean') throw new RuleError('"damaged" must be true or false.');
  res.status(201).json(result(await setDamaged(
    objectId(req.params.id, 'roll'), body.damaged, adjustmentMeta(body),
  )));
}));

// History filters: type=received|consumed|adjustments, search (SKU, product or roll), from, to.
router.get('/movements', route(async (req, res) => {
  const filter = {};
  const types = {
    received: ['receipt'],
    consumed: ['cut'],
    adjustments: ['adjustment', 'damage', 'restore'],
  };
  const type = text(req.query.type, 'Type');
  if (Object.hasOwn(types, type)) filter.type = { $in: types[type] };

  const search = text(req.query.search, 'Search');
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    const [products, rolls] = await Promise.all([
      Product.find({ $or: [{ name: pattern }, { sku: pattern }] }).select('_id').lean(),
      Roll.find({ code: pattern }).select('_id').limit(500).lean(),
    ]);
    filter.$or = [
      { product: { $in: products.map((p) => p._id) } },
      { roll: { $in: rolls.map((r) => r._id) } },
    ];
  }

  // Dates are calendar days in India Standard Time.
  const day = (value, time) => {
    if (!value) return null;
    const date = new Date(`${text(value, 'Date')}T${time}+05:30`);
    if (Number.isNaN(date.getTime())) throw new RuleError('Enter dates as YYYY-MM-DD.');
    return date;
  };
  const from = day(req.query.from, '00:00:00.000');
  const to = day(req.query.to, '23:59:59.999');
  if (from || to) filter.createdAt = { ...(from && { $gte: from }), ...(to && { $lte: to }) };

  // The history page shows only the latest 200 movements. Older entries stay in the ledger; narrow the dates or search to reach them.
  const HISTORY_MAX = 200;
  const { page, limit, skip } = pagination(req.query, 25);
  const [items, count] = await Promise.all([
    skip >= HISTORY_MAX ? [] : findMovements(filter, { skip, limit: Math.min(limit, HISTORY_MAX - skip) }), // limit(0) would mean no limit
    Movement.countDocuments(filter),
  ]);
  res.json({ items: items.map(presentMovement), total: Math.min(count, HISTORY_MAX), page, limit });
}));

export default router;
