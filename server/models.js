import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const options = { timestamps: true };

const productSchema = new Schema({
  name: { type: String, required: true, trim: true },
  sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
  category: { type: String, required: true, index: true },
  brand: { type: String, required: true },
  widthMm: { type: Number, required: true, min: 0 },
  thicknessMicron: { type: Number, required: true, min: 0 },
  standardRollMetres: { type: Number, required: true, min: 0 },
  purchasePrice: { type: Number, required: true, min: 0 }, // INR per standard roll
  sellingPrice: { type: Number, required: true, min: 0 }, // INR per standard roll
  minRolls: { type: Number, default: 0, min: 0 },
  minMetres: { type: Number, default: 0, min: 0 },
  active: { type: Boolean, default: true },
}, options);

const vendorSchema = new Schema({
  name: { type: String, required: true, unique: true, trim: true },
  contactPerson: String,
  phone: String,
  email: String,
  address: String,
  gstin: String,
}, options);

// One document per delivery line.
const receiptSchema = new Schema({
  product: ref('Product'),
  vendor: ref('Vendor'),
  rollCount: { type: Number, required: true, min: 1 },
  lengthPerRollMm: { type: Number, required: true, min: 1 },
  pricePerRoll: { type: Number, required: true, min: 0 },
  invoiceNumber: String,
  purchaseDate: { type: Date, required: true },
  receivedBy: String,
  notes: String,
}, options);

// One document per physical roll. This collection is the source of truth for stock.
const rollSchema = new Schema({
  code: { type: String, required: true, unique: true },
  product: ref('Product'),
  vendor: ref('Vendor'),
  receipt: ref('Receipt'),
  originalMm: { type: Number, required: true, min: 1 },
  remainingMm: { type: Number, required: true, min: 0 },
  costPerMetre: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['available', 'consumed', 'damaged'], default: 'available' },
}, options);
rollSchema.index({ product: 1, status: 1 });

// Append-only audit ledger of every change to a roll.
const movementSchema = new Schema({
  type: { type: String, enum: ['receipt', 'cut', 'adjustment', 'damage', 'restore'], required: true },
  product: ref('Product'),
  roll: ref('Roll'),
  vendor: ref('Vendor'),
  changeMm: { type: Number, required: true }, // signed change to available stock
  balanceMm: { type: Number, required: true }, // length on the roll afterwards
  reference: String, // job card or invoice number
  person: String,
  note: String,
}, options);
movementSchema.index({ createdAt: -1 });
movementSchema.index({ product: 1, createdAt: -1 });

const counterSchema = new Schema({ _id: String, value: { type: Number, default: 0 } });

const enquirySchema = new Schema({
  name: { type: String, required: true },
  company: String,
  email: { type: String, required: true },
  phone: String,
  message: { type: String, required: true },
}, options);

export const Product = model('Product', productSchema);
export const Vendor = model('Vendor', vendorSchema);
export const Receipt = model('Receipt', receiptSchema);
export const Roll = model('Roll', rollSchema);
export const Movement = model('Movement', movementSchema);
export const Counter = model('Counter', counterSchema);
export const Enquiry = model('Enquiry', enquirySchema);
