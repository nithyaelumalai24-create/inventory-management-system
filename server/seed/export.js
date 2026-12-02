// Writes the sample database as JSON files that mongoimport or Compass can load.
import { mkdirSync, writeFileSync } from 'node:fs';
import { generate } from './generate.js';

const isId = (key, value) => typeof value === 'string' && /^[a-f\d]{24}$/.test(value)
  && ['_id', 'product', 'vendor', 'receipt', 'roll'].includes(key);

mkdirSync('database', { recursive: true });
for (const [name, documents] of Object.entries(generate())) {
  const json = JSON.stringify(documents, function replacer(key, value) {
    if (isId(key, value)) return { $oid: value };
    if (this[key] instanceof Date) return { $date: this[key].toISOString() };
    return value;
  });
  writeFileSync(`database/${name}.json`, json);
  console.log(`database/${name}.json: ${documents.length}`);
}
