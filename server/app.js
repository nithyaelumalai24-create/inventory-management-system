import compression from 'compression';
import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isConnected } from './db.js';
import { errorHandler } from './lib/http.js';
import misc from './routes/misc.js';
import products from './routes/products.js';
import stock from './routes/stock.js';
import vendors from './routes/vendors.js';

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../client/dist');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(compression());
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
    next();
  });
  app.use(express.json({ limit: '50kb' }));

  // Public pages never need the database. Only /api does, so say so plainly while it is unavailable.
  app.use('/api', (req, res, next) => {
    if (isConnected()) return next();
    res.set('Retry-After', '10').status(503).json({ error: 'The service is temporarily unavailable. Please try again in a minute.' });
  });

  app.use('/api/products', products);
  app.use('/api/vendors', vendors);
  app.use('/api', stock);
  app.use('/api', misc);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown API route.' }));

  // Hashed build files can be cached for a year; HTML is always revalidated.
  app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y' }));
  // redirect:false + this rewrite serve /products from products/index.html without a 301.
  app.get(/^\/(products|industries|capabilities|contact)\/?$/, (req, res) => {
    res.sendFile(path.join(dist, req.params[0], 'index.html'));
  });
  app.use(express.static(dist, { redirect: false }));

  // The portals are client-rendered: any path below them gets the same HTML shell.
  app.get(/^\/(employee|admin)(\/.*)?$/, (req, res) => {
    res.set('X-Robots-Tag', 'noindex').sendFile(path.join(dist, 'portal.html'));
  });
  app.use((req, res) => {
    const notFound = path.join(dist, '404.html');
    if (existsSync(notFound)) return res.status(404).sendFile(notFound);
    res.status(404).send('Not found. Run "npm run build" first.');
  });

  app.use(errorHandler);
  return app;
}
