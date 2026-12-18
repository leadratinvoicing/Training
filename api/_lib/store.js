import { Redis } from '@upstash/redis';
import { createCore } from './core.js';

let core = null;

/** Returns the server logic bound to Upstash Redis, or throws "Storage not connected". */
export function getCore() {
  if (core) return core;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error('Storage not connected');
  core = createCore(new Redis({ url, token, automaticDeserialization: false }));
  return core;
}
