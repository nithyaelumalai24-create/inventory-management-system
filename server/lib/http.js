import { RuleError } from './inventory.js';

/** Forward rejected promises to the Express error handler. */
export const route = (handler) => (req, res, next) => handler(req, res).catch(next);

/** Only accept plain strings, which also blocks query-operator injection such as {"$ne": null}. */
export function text(value, label, { required = false, max = 200 } = {}) {
  if (value !== undefined && value !== null && typeof value !== 'string') {
    throw new RuleError(`${label} must be text.`);
  }
  const clean = (value ?? '').trim();
  if (required && !clean) throw new RuleError(`${label} is required.`);
  if (clean.length > max) throw new RuleError(`${label} must be ${max} characters or fewer.`);
  return clean;
}

export function number(value, label, { min = 0, max = 1e9, integer = false } = {}) {
  const n = value === '' || value === null || value === undefined ? NaN : Number(value);
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) {
    throw new RuleError(`${label} must be ${integer ? 'a whole number' : 'a number'} from ${min} to ${max}.`);
  }
  return n;
}

export function objectId(value, label) {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
    throw new RuleError(`Select a valid ${label}.`);
  }
  return value;
}

export function pagination(query, defaultLimit = 20) {
  const page = Math.max(1, Math.floor(Number(query.page)) || 1);
  const limit = Math.min(500, Math.max(1, Math.floor(Number(query.limit)) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof RuleError) return res.status(error.status).json({ error: error.message });
  if (error.code === 11000) return res.status(409).json({ error: 'A record with that value already exists.' });
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ error: error.message });
  }
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
  console.error(error);
  res.status(500).json({ error: 'Something went wrong on the server. Try again.' });
}
