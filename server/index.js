import { MONGODB_URI, PORT } from './lib/env.js';
import { createApp } from './app.js';
import { connectWithRetry } from './db.js';

// The website starts at once. The database connects in the background and keeps retrying,
// so a slow or unavailable MongoDB never takes the public pages down.
createApp().listen(PORT, () => console.log(`Motobond is running at http://localhost:${PORT}`));
connectWithRetry(MONGODB_URI);
