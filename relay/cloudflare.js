// The relay on Cloudflare Workers.
import { createRelay } from './relay.js';
import words from '../client/kind-words.json';
export default { fetch: createRelay({ words }) };
