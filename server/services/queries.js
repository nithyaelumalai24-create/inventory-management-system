import { Movement, Product, Roll } from '../models.js';
import { isLowStock, toMetres } from '../lib/inventory.js';

/** Map of productId -> available rolls, length and value, computed from the rolls themselves. */
export async function stockByProduct() {
  const rows = await Roll.aggregate([
    { $match: { status: 'available' } },
    {
      $group: {
        _id: '$product',
        rolls: { $sum: 1 },
        lengthMm: { $sum: '$remainingMm' },
        value: { $sum: { $multiply: [{ $divide: ['$remainingMm', 1000] }, '$costPerMetre'] } },
      },
    },
  ]);
  return new Map(rows.map((row) => [String(row._id), row]));
}

const EMPTY = { rolls: 0, lengthMm: 0, value: 0 };

export function withStock(product, stockMap) {
  const stock = stockMap.get(String(product._id)) || EMPTY;
  return {
    ...product,
    availableRolls: stock.rolls,
    availableMetres: toMetres(stock.lengthMm),
    stockValue: stock.value,
    lowStock: isLowStock(product, stock),
  };
}

export function presentRoll(roll) {
  const { originalMm, remainingMm, ...rest } = roll;
  return { ...rest, originalMetres: toMetres(originalMm), remainingMetres: toMetres(remainingMm) };
}

export function presentMovement(movement) {
  const { changeMm, balanceMm, ...rest } = movement;
  return { ...rest, changeMetres: toMetres(changeMm), balanceMetres: toMetres(balanceMm) };
}

export function findMovements(filter, { skip = 0, limit = 20 } = {}) {
  return Movement.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit)
    .populate('product', 'name sku')
    .populate('roll', 'code')
    .populate('vendor', 'name')
    .lean();
}

export async function dashboard() {
  const [products, stock, recent] = await Promise.all([
    Product.find().lean(),
    stockByProduct(),
    findMovements({}, { limit: 8 }),
  ]);
  const rows = products.map((product) => withStock(product, stock));
  const lowStock = rows
    .filter((row) => row.lowStock)
    .sort((a, b) => a.availableMetres - b.availableMetres);
  const sum = (key) => rows.reduce((total, row) => total + row[key], 0);

  return {
    totalProducts: rows.filter((row) => row.active).length,
    totalRolls: sum('availableRolls'),
    totalMetres: Math.round(sum('availableMetres') * 1000) / 1000,
    inventoryValue: Math.round(sum('stockValue')),
    lowStockCount: lowStock.length,
    lowStock: lowStock.slice(0, 10),
    recentMovements: recent.map(presentMovement),
  };
}
