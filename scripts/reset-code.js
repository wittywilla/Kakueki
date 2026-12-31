// For an owner who has lost both their password and their recovery code. Run it on the server computer: npm run reset-code -- "Name"
import { existsSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { openDb } from '../server/db.js'; import { createAccounts } from '../server/accounts.js';
const dir = process.env.DATA_DIR || join(dirname(fileURLToPath(import.meta.url)), '..', 'data'), name = process.argv[2];
if (!name || !existsSync(join(dir, 'kakueki.db'))) { console.error(name ? `No Kakueki data in ${dir}. If it's somewhere else, set DATA_DIR.` : 'Usage: npm run reset-code -- "Name"'); process.exit(1); }
const db = openDb(dir), sql = s => db.prepare(s), u = sql('SELECT id, name FROM users WHERE name=?').get(name);
if (!u) { console.error(`Nobody here is called ${name}. Accounts: ${sql('SELECT name FROM users').all().map(x => x.name).join(', ') || 'none'}`); process.exit(1); }
console.log(`Reset code for ${u.name}: ${await createAccounts({ sql, tx: f => f(), Fail: Error }).giveReset(u.id)}\nIt works once, for 24 hours. On the sign-in page, choose "I forgot my password".`); db.close();
