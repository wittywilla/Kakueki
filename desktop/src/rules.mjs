// The app's decisions, kept apart from Electron so they can be tested with plain Node.
import { accessSync, constants, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { posix, win32 } from 'node:path';

export const FOLDER = 'Kakueki Data', RESTART = 75;

// A portable copy keeps everything in a folder beside itself, so it can live on a USB stick. Returns null for an installed copy.
// moved: macOS runs a fresh download from a hidden, temporary place, so "beside itself" would be lost.
export function portableHome({ platform, env, exe, marked }) {
  if (platform === 'win32') return env.PORTABLE_EXECUTABLE_DIR ? { dir: win32.join(env.PORTABLE_EXECUTABLE_DIR, FOLDER) } : null;
  if (platform === 'linux') return env.APPIMAGE ? { dir: posix.join(posix.dirname(env.APPIMAGE), FOLDER) } : null;
  if (platform !== 'darwin' || !marked) return null;
  const app = /^(.*?\.app)\/Contents\//.exec(exe)?.[1]; if (!app) return null;
  return /\/AppTranslocation\//.test(exe) ? { moved: true } : { dir: posix.join(posix.dirname(app), FOLDER) };
}
export function canKeep(dir) { try { mkdirSync(dir, { recursive: true }); accessSync(dir, constants.W_OK); return true; } catch { return false; } }

// What the app remembers about itself: its port, its window, and another server if one was chosen.
export function readNotes(file) { try { const n = JSON.parse(readFileSync(file, 'utf8')); return n && typeof n === 'object' && !Array.isArray(n) ? n : {}; } catch { return {}; } }
export function saveNotes(file, notes) { try { writeFileSync(file + '.new', JSON.stringify(notes, null, 2)); renameSync(file + '.new', file); return true; } catch { return false; } }

// Browsers keep saved answers and sign-ins by address, and the port is part of the address. So each copy picks one port, once, and stays with it.
// The range is below the ones systems hand out to other programs.
const FROM = 20000, SPAN = 10000, goodPort = p => Number.isInteger(p) && p > 1023 && p < 65536;
export const isFree = port => new Promise(done => { const s = createServer(); s.once('error', () => done(false)); s.listen({ port, host: '127.0.0.1', exclusive: true }, () => s.close(() => done(true))); });
const pause = ms => new Promise(r => setTimeout(r, ms));
// guest: the usual port is taken, so this one is for now only and mustn't be remembered.
export async function choosePort(saved, { free = isFree, random = Math.random, tries = 20, wait = 250 } = {}) {
  if (goodPort(saved)) for (let i = 0; i < tries; i++) { if (await free(saved)) return { port: saved, guest: false }; await pause(wait); }
  for (let i = 0; i < 200; i++) { const port = FROM + Math.floor(random() * SPAN); if (port !== saved && await free(port)) return { port, guest: goodPort(saved) }; }
  throw new Error('No free port was found.');
}

// Settings meant for a server someone hosts don't belong in the app, even if this computer has them set.
const HOSTING = ['KAKUEKI_STARTER', 'SECURE_COOKIE', 'ALLOW_SIGNUP', 'CONTENT_DIR', 'TTS_URL', 'STT_URL', 'VOICE_ENGINES', 'NODE_OPTIONS'];
export function serverEnv(env, { port, dataDir }) { const e = { ...env }; for (const k of Object.keys(e)) if (HOSTING.includes(k.toUpperCase())) delete e[k]; return { ...e, HOST: '127.0.0.1', PORT: String(port), DATA_DIR: dataDir, KAKUEKI_DESKTOP: '1', KAKUEKI_RESTARTS: '1' }; }

// After the server stops: restart it when it asked to, or after one bad moment. If it keeps stopping, say so instead of looping.
export const afterStop = ({ code, quitting, ranFor }) => (quitting ? 'done' : code === RESTART || ranFor > 60000 ? 'restart' : 'tell');

const originOf = url => { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.origin : null; } catch { return null; } };
export const isHome = (url, home) => !!home && originOf(url) === home;
// Web links open in the person's own browser. Anything else, such as file: or another program's links, is dropped.
export const opensOutside = (url, home) => { const o = originOf(url); return !!o && o !== home && o.startsWith('https:'); };
// Only the microphone, only for Kakueki's own page, and never together with a camera.
export const mayAsk = (permission, { url, types }, home) => permission === 'media' && isHome(url, home) && Array.isArray(types) && types.length > 0 && types.every(t => t === 'audio');

// The address of another Kakueki, as someone might type it. Without "http", https is meant.
export function serverAddress(text) {
  const t = String(text || '').trim(); if (!t || t.length > 300 || /\s/.test(t)) return null;
  const o = originOf(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : 'https://' + t); if (!o) return null; const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : 'https://' + t); return u.username || u.password ? null : o;
}
export const looksLikeKakueki = s => !!s && typeof s === 'object' && typeof s.needsSetup === 'boolean' && typeof s.signup === 'boolean' && 'user' in s;

// Puts the window back where it was, unless that screen is gone.
const MIN = { width: 380, height: 560 };
export function windowPlace(saved, areas) {
  const main = areas[0], fit = (v, lo, hi) => Math.round(Math.max(Math.min(lo, hi), Math.min(v, hi))), ok = saved && ['width', 'height'].every(k => Number.isFinite(saved[k]));
  const on = ok && Number.isFinite(saved.x) && Number.isFinite(saved.y) ? areas.find(a => saved.x + saved.width > a.x + 80 && saved.x < a.x + a.width - 80 && saved.y >= a.y - 10 && saved.y < a.y + a.height - 60) : null, a = on || main;
  const size = { width: fit(ok ? saved.width : 1240, MIN.width, a.width), height: fit(ok ? saved.height : 880, MIN.height, a.height) };
  return { ...size, ...(on && { x: Math.round(saved.x), y: Math.round(saved.y) }), minWidth: Math.min(MIN.width, a.width), minHeight: Math.min(MIN.height, a.height) };
}
