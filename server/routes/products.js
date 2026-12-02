import { Router } from 'express';
import { Product, Roll } from '../models.js';
import { RuleError, escapeRegex } from '../lib/inventory.js';
import { number, objectId, pagination, route, text } from '../lib/http.js';
import { presentRoll, stockByProduct, withStock } from '../services/queries.js';

const router = Router();

function readProduct(body = {}) {
  const positive = (key, label) => number(body[key], label, { min: 0.001 });
  return {
    name: text(body.name, 'Product name', { required: true }),
    sku: text(body.sku, 'SKU', { required: true, max: 40 }).toUpperCase(),
    category: text(body.category, 'Category', { required: true }),
    brand: text(body.brand, 'Brand', { required: true }),
    widthMm: positive('widthMm', 'Width'),
    thicknessMicron: positive('thicknessMicron', 'Thickness'),
    standardRollMetres: number(body.standardRollMetres, 'Standard roll length', { min: 0.001, max: 10000 }),
    purchasePrice: number(body.purchasePrice, 'Purchase price'),
    sellingPrice: number(body.sellingPrice, 'Selling price'),
    minRolls: number(body.minRolls, 'Minimum rolls', { integer: true }),
    minMetres: number(body.minMetres, 'Minimum metres'),
  };
}

router.get('/', route(async (req, res) => {
  const search = text(req.query.search, 'Search');
  const category = text(req.query.category, 'Category');
  const status = text(req.query.status, 'Status'); // active | inactive | all
  const level = text(req.query.level, 'Stock level'); // low | out

  const filter = {};
  if (status === 'inactive') filter.active = false;
  else if (status !== 'all') filter.active = true;
  if (category) filter.category = category;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { sku: pattern }];
  }

  // About 200 products: merging stock in memory is simple and fast at this size.
  const [products, stock, categories] = await Promise.all([
    Product.find(filter).sort({ name: 1 }).lean(),
    stockByProduct(),
    Product.distinct('category'),
  ]);
  let rows = products.map((product) => withStock(product, stock));
  if (level === 'low') rows = rows.filter((row) => row.lowStock);
  if (level === 'out') rows = rows.filter((row) => row.availableRolls === 0);

  // The inventory screen asks for at most 200 rows (max=200). Other screens that need every product do not send it.
  const max = Math.floor(Number(req.query.max)) || Infinity;
  if (rows.length > max) rows = rows.slice(0, max);
  const { page, limit, skip } = pagination(req.query);
  res.json({ items: rows.slice(skip, skip + limit), total: rows.length, page, limit, categories: categories.sort() });
}));

router.get('/:id', route(async (req, res) => {
  const id = objectId(req.params.id, 'product');
  const [product, rolls, stock] = await Promise.all([
    Product.findById(id).lean(),
    Roll.find({ product: id }).sort({ code: 1 }).populate('vendor', 'name').lean(),
    stockByProduct(),
  ]);
  if (!product) throw new RuleError('Product not found.', 404);
  res.json({ ...withStock(product, stock), rolls: rolls.map(presentRoll) });
}));

router.post('/', route(async (req, res) => {
  res.status(201).json(await Product.create(readProduct(req.body)));
}));

router.put('/:id', route(async (req, res) => {
  const product = await Product.findByIdAndUpdate(
    objectId(req.params.id, 'product'), readProduct(req.body), { new: true, runValidators: true },
  );
  if (!product) throw new RuleError('Product not found.', 404);
  res.json(product);
}));

// Products are deactivated, never deleted, so that stock history stays intact.
router.patch('/:id/active', route(async (req, res) => {
  if (typeof req.body?.active !== 'boolean') throw new RuleError('"active" must be true or false.');
  const product = await Product.findByIdAndUpdate(
    objectId(req.params.id, 'product'), { active: req.body.active }, { new: true },
  );
  if (!product) throw new RuleError('Product not found.', 404);
  res.json(product);
}));

export default router;
