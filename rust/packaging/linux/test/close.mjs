// Asks a window to close, as its close button does. xdotool can't on most systems: its "windowclose" destroys the window instead, and the app never hears about it.
// This is the few messages of the X11 protocol that it takes: https://www.x.org/releases/X11R7.7/doc/xproto/x11protocol.html
import { connect } from 'node:net';

const fill = n => (n + 3) & ~3;
export function closeWindow(id, socket = `/tmp/.X11-unix/X${/:(\d+)/.exec(process.env.DISPLAY)[1]}`) {
  return new Promise((done, fail) => {
    const s = connect(socket), atoms = []; let got = Buffer.alloc(0), ready = false; s.setTimeout(10000, () => s.destroy(new Error("the screen didn't answer"))); s.on('error', fail); s.on('close', () => fail(new Error('the screen hung up')));
    const hello = Buffer.alloc(12); hello.write('l'); hello.writeUInt16LE(11, 2); s.write(hello);
    const ask = name => { const b = Buffer.alloc(8 + fill(name.length)); b[0] = 16; b.writeUInt16LE(b.length / 4, 2); b.writeUInt16LE(name.length, 4); b.write(name, 8, 'latin1'); return b; };
    s.on('data', d => {
      got = Buffer.concat([got, d]);
      if (!ready) { if (got.length < 8) return; const n = 8 + got.readUInt16LE(6) * 4; if (got.length < n) return; if (got[0] !== 1) return s.destroy(new Error(`the screen refused: ${got.subarray(8, 8 + got[1]).toString()}`)); got = got.subarray(n); ready = true; s.write(Buffer.concat([ask('WM_PROTOCOLS'), ask('WM_DELETE_WINDOW')])); }
      while (ready && got.length >= 32 && atoms.length < 2) { if (got[0] === 0) return s.destroy(new Error(`X error ${got[1]}`)); if (got[0] === 1) atoms.push(got.readUInt32LE(8)); got = got.subarray(32); }
      if (atoms.length < 2 || s.sent) return; s.sent = true;
      const b = Buffer.alloc(44); b[0] = 25; b.writeUInt16LE(11, 2); b.writeUInt32LE(+id, 4); b[12] = 33; b[13] = 32; b.writeUInt32LE(+id, 16); b.writeUInt32LE(atoms[0], 20); b.writeUInt32LE(atoms[1], 24);
      s.end(b, () => { s.removeAllListeners('close'); done(); });
    });
  });
}
