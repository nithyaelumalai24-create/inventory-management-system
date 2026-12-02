// Load .env if present (built into Node 20.12+, so no extra dependency).
try {
  process.loadEnvFile();
} catch {
  // No .env file: use real environment variables and defaults.
}
export const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/motobond';
export const PORT = Number(process.env.PORT) || 5000;
