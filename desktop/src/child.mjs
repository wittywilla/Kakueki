// Runs Kakueki's own server, unchanged, in a process of its own. It answers only on this computer.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
process.parentPort.on('message', e => { if (e.data === 'stop') process.exit(0); }); // leaving this way also stops the optional voice engines
const main = join(process.env.KAKUEKI_ROOT, 'server', 'index.js');
process.argv[1] = main; // the server starts itself when it's the program being run
await import(pathToFileURL(main).href);
