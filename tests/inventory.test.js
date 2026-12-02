import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  RuleError, isLowStock, parseLength, planAdjustment, planCut, rollCode, rollValue, toMm,
} from '../server/lib/inventory.js';
import { generate } from '../server/seed/generate.js';

const roll = (over = {}) => ({ originalMm: toMm(100), remainingMm: toMm(100), status: 'available', ...over });

test('cutting 35 m from a 100 m roll leaves 65 m available', () => {
  assert.deepEqual(planCut(roll(), toMm(35)), { remainingMm: 65000, status: 'available' });
});

test('cannot cut more than the roll holds, even by 1 mm', () => {
  assert.throws(() => planCut(roll({ remainingMm: 65000 }), 65001), /Only 65 m is left/);
});

test('using the whole roll marks it consumed', () => {
  assert.deepEqual(planCut(roll(), 100000), { remainingMm: 0, status: 'consumed' });
});

test('damaged and consumed rolls cannot be cut', () => {
  assert.throws(() => planCut(roll({ status: 'damaged' }), 1000), /damaged/);
  assert.throws(() => planCut(roll({ status: 'consumed', remainingMm: 0 }), 1000), RuleError);
});

test('decimal lengths do not drift', () => {
  let current = roll({ originalMm: toMm(1), remainingMm: toMm(1) });
  for (let i = 0; i < 10; i += 1) current = { ...current, ...planCut(current, parseLength('0.1')) };
  assert.equal(current.remainingMm, 0);
});

test('length validation rejects bad input', () => {
  for (const bad of ['', 'abc', -1, 0, null, undefined, Infinity, 10001, '1.0001']) {
    assert.throws(() => parseLength(bad), RuleError, `accepted ${bad}`);
  }
  assert.equal(parseLength(0, 'Length', { allowZero: true }), 0);
});

test('adjustments stay within the original length', () => {
  assert.equal(planAdjustment(roll({ remainingMm: 60000 }), 58000).changeMm, -2000);
  assert.throws(() => planAdjustment(roll(), 100001), /original/);
  assert.throws(() => planAdjustment(roll(), 100000), /same/);
});

test('low stock is below either threshold, never for inactive products', () => {
  const product = { active: true, minRolls: 3, minMetres: 100 };
  assert.equal(isLowStock(product, { rolls: 3, lengthMm: 100000 }), false);
  assert.equal(isLowStock(product, { rolls: 2, lengthMm: 200000 }), true);
  assert.equal(isLowStock(product, { rolls: 5, lengthMm: 99999 }), true);
  assert.equal(isLowStock({ ...product, active: false }, { rolls: 0, lengthMm: 0 }), false);
});

test('value uses the remaining length; roll codes are padded', () => {
  assert.equal(rollValue({ remainingMm: 65000, costPerMetre: 2 }), 130);
  assert.equal(rollCode(7), 'MB-R-000007');
});

test('sample data has 200 products and a ledger that matches every roll', () => {
  const { products, rolls, movements } = generate();
  assert.equal(products.length, 200);
  assert.equal(new Set(products.map((p) => p.sku)).size, 200);
  assert.equal(new Set(rolls.map((r) => r.code)).size, rolls.length);
  const ledger = new Map();
  for (const m of movements) ledger.set(m.roll, (ledger.get(m.roll) || 0) + m.changeMm);
  for (const r of rolls) {
    assert.equal(ledger.get(r._id), r.status === 'damaged' ? 0 : r.remainingMm, r.code);
  }
});
