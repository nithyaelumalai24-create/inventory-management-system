import { Router } from 'express';
import { Enquiry } from '../models.js';
import { RuleError } from '../lib/inventory.js';
import { route, text } from '../lib/http.js';
import { dashboard } from '../services/queries.js';

const router = Router();

router.get('/dashboard', route(async (req, res) => res.json(await dashboard())));

router.get('/enquiries', route(async (req, res) => {
  res.json(await Enquiry.find().sort({ createdAt: -1 }).limit(100).lean());
}));

router.post('/enquiries', route(async (req, res) => {
  const body = req.body || {};
  // Honeypot: people never see this field, simple bots fill it in.
  if (body.website) return res.status(201).json({ ok: true });
  const email = text(body.email, 'Email', { required: true });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new RuleError('Enter a valid email address.');
  await Enquiry.create({
    name: text(body.name, 'Name', { required: true }),
    company: text(body.company, 'Company'),
    email,
    phone: text(body.phone, 'Phone', { max: 20 }),
    message: text(body.message, 'Message', { required: true, max: 2000 }),
  });
  res.status(201).json({ ok: true });
}));

export default router;
