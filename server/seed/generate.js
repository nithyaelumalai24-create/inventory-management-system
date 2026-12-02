// Deterministic sample data: the same input always gives the same database.
// All companies, brands and people here are fictional.
import { createHash } from 'node:crypto';
import { rollCode, toMm } from '../lib/inventory.js';

const id = (key) => createHash('sha1').update(key).digest('hex').slice(0, 24);

let state = 20261130;
const random = () => {
  state = (state * 48271) % 2147483647;
  return state / 2147483647;
};
const between = (min, max) => Math.floor(random() * (max - min + 1)) + min;
const pick = (list) => list[between(0, list.length - 1)];

// [category, code, thickness (micron), roll length (m), price per mm width per roll (INR)]
const CATEGORIES = [
  ['Masking Tape', 'MSK', 140, 50, 4],
  ['Acrylic Foam Tape', 'AFT', 800, 33, 38],
  ['Double-Sided Tissue Tape', 'DST', 110, 50, 7],
  ['PVC Pinstripe Tape', 'PIN', 130, 45, 11],
  ['Paint Protection Film', 'PPF', 200, 30, 52],
  ['Reflective Tape', 'REF', 250, 45, 29],
  ['Wrap Vinyl Strip', 'WRV', 100, 50, 18],
  ['Application Transfer Tape', 'APT', 90, 100, 5],
  ['PET Heat-Resistant Tape', 'PET', 60, 66, 14],
  ['Cloth Harness Tape', 'CHT', 280, 25, 9],
];
const BRANDS = ['Adhera', 'Fixline', 'Gripwell', 'Veltrix'];
const FINISHES = ['Standard', 'High Tack', 'Low Residue', 'Matte Black', 'UV Stable'];
const WIDTHS = [6, 9, 12, 19];

const VENDORS = [
  'Sahyadri Adhesives', 'Deccan Polymer Supply', 'Northline Tapes', 'Coastal Coatings Trading',
  'Pragati Industrial Films', 'Apex Converting Works', 'Meridian Speciality Tapes', 'Vindhya Packaging Co',
];
const CONTACTS = ['A. Kulkarni', 'R. Iyer', 'S. Malhotra', 'N. Fernandes', 'P. Deshmukh', 'K. Reddy', 'M. Shah', 'T. Verma'];
const PEOPLE = ['Ravi', 'Sunita', 'Imran', 'Deepa', 'Arjun'];

export function generate(now = new Date('2026-11-30T12:00:00+05:30')) {
  state = 20261130;
  const daysAgo = (days) => new Date(now.getTime() - days * 86_400_000);
  const stamp = (date) => ({ createdAt: date, updatedAt: date });

  const vendors = VENDORS.map((name, i) => ({
    _id: id(`vendor-${i}`),
    name,
    contactPerson: CONTACTS[i],
    phone: `+91 00000 000${String(i + 1).padStart(2, '0')}`,
    email: `sales@vendor${i + 1}.example.com`,
    address: 'Sample address, India',
    gstin: '',
    ...stamp(daysAgo(120)),
  }));

  const products = [];
  for (const [category, code, thickness, length, rate] of CATEGORIES) {
    // 10 categories x 4 widths x 5 finishes = 200 products
    for (const [w, width] of WIDTHS.entries()) {
      for (const [f, finish] of FINISHES.entries()) {
        const sku = `MB-${code}-${String(width).padStart(3, '0')}-${f + 1}`;
        const purchasePrice = Math.round(rate * width * (1 + f * 0.08));
        products.push({
          _id: id(sku),
          name: `${finish} ${category} ${width} mm`,
          sku,
          category,
          brand: BRANDS[(w + f) % BRANDS.length],
          widthMm: width,
          thicknessMicron: thickness,
          standardRollMetres: length,
          purchasePrice,
          sellingPrice: Math.round(purchasePrice * 1.35),
          minRolls: 3,
          minMetres: length * 2,
          active: true,
          ...stamp(daysAgo(120)),
        });
      }
    }
  }

  const receipts = [];
  const rolls = [];
  const movements = [];
  const move = (key, roll, date, fields) => movements.push({
    _id: id(key), product: roll.product, roll: roll._id, vendor: roll.vendor, ...fields, ...stamp(date),
  });

  products.forEach((product, p) => {
    // Every 9th product is deliberately short and every 47th is out of stock.
    const count = p % 47 === 46 ? 0 : p % 9 === 4 ? between(1, 2) : between(4, 8);
    if (!count) return;
    const vendor = vendors[(p + between(0, 2)) % vendors.length];
    const age = between(20, 90);
    const date = daysAgo(age);
    const lengthMm = toMm(product.standardRollMetres);
    const receipt = {
      _id: id(`receipt-${p}`),
      product: product._id,
      vendor: vendor._id,
      rollCount: count,
      lengthPerRollMm: lengthMm,
      pricePerRoll: product.purchasePrice,
      invoiceNumber: `INV-${2600 + p}`,
      purchaseDate: date,
      receivedBy: pick(PEOPLE),
      notes: '',
      ...stamp(date),
    };
    receipts.push(receipt);

    for (let i = 0; i < count; i += 1) {
      const roll = {
        _id: id(`roll-${p}-${i}`),
        code: rollCode(rolls.length + 1),
        product: product._id,
        vendor: vendor._id,
        receipt: receipt._id,
        originalMm: lengthMm,
        remainingMm: lengthMm,
        costPerMetre: product.purchasePrice / product.standardRollMetres,
        status: 'available',
        ...stamp(date),
      };
      rolls.push(roll);
      move(`in-${p}-${i}`, roll, date, {
        type: 'receipt', changeMm: lengthMm, balanceMm: lengthMm,
        reference: receipt.invoiceNumber, person: receipt.receivedBy, note: '',
      });

      if (random() < 0.35) {
        const cutMm = toMm(between(3, Math.floor(product.standardRollMetres * 0.7)));
        const cutDate = daysAgo(between(0, age - 1) + random() * 0.3);
        roll.remainingMm -= cutMm;
        roll.updatedAt = cutDate;
        move(`cut-${p}-${i}`, roll, cutDate, {
          type: 'cut', changeMm: -cutMm, balanceMm: roll.remainingMm,
          reference: `JOB-${between(1000, 9999)}`, person: pick(PEOPLE), note: '',
        });
      } else if (random() < 0.02) {
        roll.status = 'damaged';
        move(`dmg-${p}-${i}`, roll, daysAgo(between(0, age - 1)), {
          type: 'damage', changeMm: -lengthMm, balanceMm: lengthMm,
          reference: '', person: pick(PEOPLE), note: 'Edge crushed in storage',
        });
      }
    }
  });

  const counters = [{ _id: 'roll', value: rolls.length }];
  return { vendors, products, receipts, rolls, movements, counters };
}
