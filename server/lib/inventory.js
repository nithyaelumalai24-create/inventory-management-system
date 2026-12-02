// Pure inventory rules. No database code here, so every rule is unit-testable.
// Lengths are stored as whole millimetres to avoid floating point drift
// (for example 100 - 99.9 must equal exactly 0.1 m).

export class RuleError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export const MAX_ROLL_METRES = 10000;
export const MAX_ROLLS_PER_RECEIPT = 500;

export const toMm = (metres) => Math.round(Number(metres) * 1000);
export const toMetres = (mm) => mm / 1000;

/** Validates a length typed in metres and returns millimetres. */
export function parseLength(value, label = 'Length', { allowZero = false } = {}) {
  const metres = typeof value === 'string' && value.trim() === '' ? NaN : Number(value);
  if (value === null || value === undefined || !Number.isFinite(metres)) {
    throw new RuleError(`${label} must be a number.`);
  }
  const mm = toMm(metres);
  if (mm < 0 || (!allowZero && mm === 0)) {
    throw new RuleError(`${label} must be ${allowZero ? 'zero or more' : 'greater than zero'}.`);
  }
  if (metres > MAX_ROLL_METRES) throw new RuleError(`${label} cannot exceed ${MAX_ROLL_METRES} m.`);
  if (Math.abs(metres * 1000 - mm) > 1e-6) {
    throw new RuleError(`${label} supports at most 3 decimal places (1 mm).`);
  }
  return mm;
}

export function planCut(roll, cutMm) {
  if (roll.status === 'damaged') throw new RuleError('This roll is marked damaged and cannot be cut.', 409);
  if (roll.status !== 'available' || roll.remainingMm <= 0) {
    throw new RuleError('This roll has no length left.', 409);
  }
  if (cutMm <= 0) throw new RuleError('Cutting length must be greater than zero.');
  if (cutMm > roll.remainingMm) {
    throw new RuleError(`Cannot cut ${toMetres(cutMm)} m. Only ${toMetres(roll.remainingMm)} m is left on this roll.`, 409);
  }
  const remainingMm = roll.remainingMm - cutMm;
  return { remainingMm, status: remainingMm === 0 ? 'consumed' : 'available' };
}

/** A stock-count correction. A roll can never hold more than it arrived with. */
export function planAdjustment(roll, newMm) {
  if (roll.status === 'damaged') throw new RuleError('Restore the roll before adjusting its length.', 409);
  if (newMm < 0) throw new RuleError('Length cannot be negative.');
  if (newMm > roll.originalMm) {
    throw new RuleError(`Length cannot exceed the original ${toMetres(roll.originalMm)} m.`);
  }
  if (newMm === roll.remainingMm) throw new RuleError('The new length is the same as the current length.');
  return { remainingMm: newMm, status: newMm === 0 ? 'consumed' : 'available', changeMm: newMm - roll.remainingMm };
}

/** A product is low when it is below either threshold. A threshold of 0 is switched off. */
export function isLowStock(product, stock) {
  if (!product.active) return false;
  const lowRolls = product.minRolls > 0 && stock.rolls < product.minRolls;
  const lowLength = product.minMetres > 0 && stock.lengthMm < toMm(product.minMetres);
  return lowRolls || lowLength;
}

/** Value of what is physically left, priced at what that roll actually cost. */
export const rollValue = (roll) => toMetres(roll.remainingMm) * roll.costPerMetre;

export const rollCode = (sequence) => `MB-R-${String(sequence).padStart(6, '0')}`;

export const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
