// A clock for timed challenges and tests. It counts up in whole milliseconds, and only while nothing is holding it.
// It never looks at the time of day, so changing the clock does nothing. A gap between two ticks longer than `gap` means the device was asleep or the page was frozen, and isn't counted.
// limit: when to call onEnd, once. It can be changed while running. say: gets each of `marks` once, when that many milliseconds are left.
export function makeClock({ limit = Infinity, now = () => performance.now(), gap = 2000, every = 200, marks = [], onTick, onEnd, say, timer = setInterval, clear = clearInterval } = {}) {
  let used = 0, at = null, beat = null, over = false, told = new Set(); const holds = new Set(['start']);
  const count = () => { if (at === null) return; const t = now(), d = t - at; at = t; if (d > 0 && d <= gap) used += d; };
  const check = () => { const left = limit - used; for (const m of marks) if (left <= m && !told.has(m)) { told.add(m); if (left > m - 1500) say?.(m); } if (!over && left <= 0) { over = true; onEnd?.(); } };
  const tick = () => { count(); if (at !== null) { onTick?.(used, limit - used); check(); } };
  return {
    start() { holds.delete('start'); if (!holds.size && at === null) at = now(); beat ??= timer(tick, every); },
    // Each hold has a name, so a recording that ends doesn't restart a clock that's also waiting for something else.
    hold(name) { count(); holds.add(name); at = null; },
    release(name) { holds.delete(name); if (!holds.size && at === null && beat !== null) at = now(); },
    stop() { count(); at = null; clear(beat); beat = null; holds.add('start'); },
    add(ms) { used += ms; check(); }, // extra time for a missed question, or a little taken off
    setLimit(ms) { limit = ms; over = false; told = new Set(marks.filter(m => ms - used <= m)); },
    get used() { count(); return Math.round(used); }, get left() { return Math.round(limit - this.used); }, get running() { return at !== null; }, get limit() { return limit; }, get holds() { return [...holds]; },
  };
}
