// WARNING: replaces all inventory data in the target database with sample data.
import mongoose from 'mongoose';
import { MONGODB_URI } from '../lib/env.js';
import { Counter, Movement, Product, Receipt, Roll, Vendor } from '../models.js';
import { generate } from './generate.js';

const data = generate();
const collections = [
  [Vendor, data.vendors], [Product, data.products], [Receipt, data.receipts],
  [Roll, data.rolls], [Movement, data.movements], [Counter, data.counters],
];

try {
  await mongoose.connect(MONGODB_URI);
  if (!process.argv.includes('--force') && (await Product.countDocuments()) > 0) {
    console.error('The database already has products. Run "npm run seed -- --force" to replace them.');
    process.exitCode = 1;
  } else {
    for (const [Model, documents] of collections) {
      await Model.deleteMany({});
      await Model.syncIndexes();
      // timestamps:false keeps the historical createdAt values from the generator.
      await Model.insertMany(documents, { timestamps: false });
      console.log(`${Model.modelName}: ${documents.length}`);
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
