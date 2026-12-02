import mongoose from 'mongoose';

let transactions = false;

export async function connect(uri, options = {}) {
  await mongoose.connect(uri, options);
  // Multi-document transactions need a replica set or sharded cluster (Atlas qualifies).
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  transactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  if (!transactions) {
    console.warn('MongoDB is standalone: roll updates stay atomic, but multi-document transactions are off.');
  }
}

export const isConnected = () => mongoose.connection.readyState === 1;

let retrying = false;
/** Connect without ever throwing: retry every 10 seconds until MongoDB answers. mongoose reconnects by itself after a later drop. */
export async function connectWithRetry(uri) {
  if (retrying) return;
  retrying = true;
  for (;;) {
    try {
      await connect(uri, { serverSelectionTimeoutMS: 5000 });
      console.log('MongoDB connected.');
      return;
    } catch (error) {
      console.error(`MongoDB is not reachable (${error.message}). The website is up; inventory and enquiries return after it connects. Retrying in 10 seconds.`);
      await mongoose.disconnect().catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 10000));
    }
  }
}

/** Run `work(session)` in a transaction when the server supports it. */
export async function atomically(work) {
  if (!transactions) return work(null);
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
