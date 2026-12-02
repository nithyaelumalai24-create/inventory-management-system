// Every stock change goes through this file, and every change writes to the ledger.
import { atomically } from '../db.js';
import { Counter, Movement, Product, Receipt, Roll, Vendor } from '../models.js';
import { RuleError, planAdjustment, planCut, rollCode, toMetres } from '../lib/inventory.js';

async function findRoll(id, session) {
  const roll = await Roll.findById(id).session(session);
  if (!roll) throw new RuleError('Roll not found.', 404);
  return roll;
}

/**
 * Compare-and-set: the update only applies if the roll still looks as we read it.
 * Two people cutting the same roll at once therefore cannot both succeed.
 */
async function updateRoll(roll, changes, session) {
  const updated = await Roll.findOneAndUpdate(
    { _id: roll._id, remainingMm: roll.remainingMm, status: roll.status },
    { $set: changes },
    { new: true, session },
  );
  if (!updated) throw new RuleError('This roll was just changed by someone else. Reload and try again.', 409);
  return updated;
}

async function record(entry, roll, session) {
  const [movement] = await Movement.create(
    [{ ...entry, roll: roll._id, product: roll.product, vendor: roll.vendor }],
    { session },
  );
  return movement;
}

export async function receiveStock(input) {
  const { productId, vendorId, rollCount, lengthPerRollMm, pricePerRoll, ...details } = input;
  const [product, vendor] = await Promise.all([Product.findById(productId), Vendor.findById(vendorId)]);
  if (!product) throw new RuleError('Product not found.', 404);
  if (!product.active) throw new RuleError('This product is deactivated. Reactivate it before receiving stock.', 409);
  if (!vendor) throw new RuleError('Vendor not found.', 404);

  return atomically(async (session) => {
    // Reserve a block of unique roll numbers in one atomic step.
    const counter = await Counter.findOneAndUpdate(
      { _id: 'roll' },
      { $inc: { value: rollCount } },
      { new: true, upsert: true, session },
    );
    const first = counter.value - rollCount + 1;

    const [receipt] = await Receipt.create(
      [{ ...details, product: productId, vendor: vendorId, rollCount, lengthPerRollMm, pricePerRoll }],
      { session },
    );
    const rolls = await Roll.insertMany(
      Array.from({ length: rollCount }, (_, i) => ({
        code: rollCode(first + i),
        product: productId,
        vendor: vendorId,
        receipt: receipt._id,
        originalMm: lengthPerRollMm,
        remainingMm: lengthPerRollMm,
        costPerMetre: pricePerRoll / toMetres(lengthPerRollMm),
        status: 'available',
      })),
      { session },
    );
    await Movement.insertMany(
      rolls.map((roll) => ({
        type: 'receipt',
        roll: roll._id,
        product: roll.product,
        vendor: roll.vendor,
        changeMm: lengthPerRollMm,
        balanceMm: lengthPerRollMm,
        reference: details.invoiceNumber,
        person: details.receivedBy,
        note: details.notes,
      })),
      { session },
    );
    return { receipt, rollCodes: rolls.map((roll) => roll.code) };
  });
}

export function cutRoll(rollId, cutMm, meta) {
  return atomically(async (session) => {
    const roll = await findRoll(rollId, session);
    const next = planCut(roll, cutMm);
    const updated = await updateRoll(roll, next, session);
    const movement = await record(
      { ...meta, type: 'cut', changeMm: -cutMm, balanceMm: next.remainingMm }, updated, session,
    );
    return { roll: updated, movement };
  });
}

export function adjustRoll(rollId, newMm, meta) {
  return atomically(async (session) => {
    const roll = await findRoll(rollId, session);
    const { changeMm, ...next } = planAdjustment(roll, newMm);
    const updated = await updateRoll(roll, next, session);
    const movement = await record(
      { ...meta, type: 'adjustment', changeMm, balanceMm: next.remainingMm }, updated, session,
    );
    return { roll: updated, movement };
  });
}

/** Damaged rolls keep their length for reference but no longer count as available. */
export function setDamaged(rollId, damaged, meta) {
  return atomically(async (session) => {
    const roll = await findRoll(rollId, session);
    if (damaged && roll.status !== 'available') throw new RuleError('Only an available roll can be marked damaged.', 409);
    if (!damaged && roll.status !== 'damaged') throw new RuleError('This roll is not marked damaged.', 409);
    const updated = await updateRoll(roll, { status: damaged ? 'damaged' : 'available' }, session);
    const movement = await record(
      {
        ...meta,
        type: damaged ? 'damage' : 'restore',
        changeMm: damaged ? -roll.remainingMm : roll.remainingMm,
        balanceMm: roll.remainingMm,
      },
      updated,
      session,
    );
    return { roll: updated, movement };
  });
}
