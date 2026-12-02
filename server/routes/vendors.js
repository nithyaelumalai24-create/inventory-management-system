import { Router } from 'express';
import { Receipt, Vendor } from '../models.js';
import { RuleError, toMetres } from '../lib/inventory.js';
import { objectId, route, text } from '../lib/http.js';

const router = Router();

function readVendor(body = {}) {
  const email = text(body.email, 'Email');
  const phone = text(body.phone, 'Phone', { max: 20 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new RuleError('Enter a valid email address.');
  if (phone && !/^\+?[\d\s-]{7,20}$/.test(phone)) throw new RuleError('Enter a valid phone number.');
  return {
    name: text(body.name, 'Vendor name', { required: true }),
    contactPerson: text(body.contactPerson, 'Contact person'),
    phone,
    email,
    address: text(body.address, 'Address', { max: 500 }),
    gstin: text(body.gstin, 'GSTIN', { max: 15 }),
  };
}

router.get('/', route(async (req, res) => {
  res.json(await Vendor.find().sort({ name: 1 }).lean());
}));

router.post('/', route(async (req, res) => {
  res.status(201).json(await Vendor.create(readVendor(req.body)));
}));

router.put('/:id', route(async (req, res) => {
  const vendor = await Vendor.findByIdAndUpdate(
    objectId(req.params.id, 'vendor'), readVendor(req.body), { new: true, runValidators: true },
  );
  if (!vendor) throw new RuleError('Vendor not found.', 404);
  res.json(vendor);
}));

// Purchase history plus a per-product summary of what this vendor has supplied.
router.get('/:id/history', route(async (req, res) => {
  const id = objectId(req.params.id, 'vendor');
  const [vendor, receipts] = await Promise.all([
    Vendor.findById(id).lean(),
    Receipt.find({ vendor: id }).sort({ purchaseDate: -1 }).populate('product', 'name sku').lean(),
  ]);
  if (!vendor) throw new RuleError('Vendor not found.', 404);

  const products = new Map();
  const purchases = receipts.map((receipt) => {
    const metres = toMetres(receipt.rollCount * receipt.lengthPerRollMm);
    const amount = receipt.rollCount * receipt.pricePerRoll;
    const key = String(receipt.product?._id);
    const row = products.get(key) || { product: receipt.product, rolls: 0, metres: 0, amount: 0 };
    row.rolls += receipt.rollCount;
    row.metres += metres;
    row.amount += amount;
    products.set(key, row);
    return { ...receipt, lengthPerRollMetres: toMetres(receipt.lengthPerRollMm), metres, amount };
  });
  res.json({ vendor, purchases, products: [...products.values()].sort((a, b) => b.amount - a.amount) });
}));

export default router;
