// The typing engine: pure logic, no DOM. Feed it characters with timestamps, read the state back.

export const IDLE_MS = 5000; // a longer pause counts as this much, so a phone call doesn't ruin a lesson
const SLOW_MS = 2000; // gaps above this say nothing about how well a key is known

export class TypingSession {
  /** mode "stop": a wrong key must be corrected on the spot. mode "free": errors stay until Backspace. */
  constructor(text, { mode = 'stop', limitMs = 0 } = {}) {
    this.chars = [...text];
    this.mode = mode;
    this.limitMs = limitMs;
    this.pos = 0;
    this.marks = new Array(this.chars.length).fill(''); // '', 'ok', 'fixed' (right after a miss) or 'bad'
    this.missed = new Set();
    this.keystrokes = 0;
    this.errors = 0;
    this.activeMs = 0;
    this.last = null;
    this.paused = false;
    this.done = false;
    this.keyStats = {};
  }

  get expected() { return this.chars[this.pos]; }

  /** Typing time up to `now`, with long pauses capped. */
  elapsed(now = this.last) {
    if (this.last === null) return 0;
    const total = this.activeMs + (this.paused ? 0 : 1) * Math.min(Math.max(0, now - this.last), IDLE_MS);
    return this.limitMs ? Math.min(total, this.limitMs) : total;
  }

  /** Stops the clock until the next key. */
  pause(now) {
    if (this.last === null || this.paused) return;
    this.activeMs = this.elapsed(now);
    this.last = now;
    this.paused = true;
  }

  /** Ends a timed test once its time is up. */
  tick(now) {
    if (!this.done && this.limitMs && this.last !== null && this.elapsed(now) >= this.limitMs) {
      this.activeMs = this.limitMs;
      this.last = now;
      this.done = true;
    }
    return this.done;
  }

  type(char, now) {
    if (this.done || this.tick(now)) return 'done';
    const gap = this.last === null || this.paused ? null : now - this.last;
    this.paused = false;
    if (gap !== null) this.activeMs += Math.min(gap, IDLE_MS);
    this.last = now;
    this.keystrokes++;

    const want = this.expected;
    const right = char === want;
    const stat = (this.keyStats[want] ||= { n: 0, err: 0, ms: 0, tn: 0 });
    if (right) {
      if (!this.missed.has(this.pos)) {
        stat.n++;
        if (gap !== null && gap < SLOW_MS) { stat.ms += gap; stat.tn++; }
      }
      this.marks[this.pos] = this.missed.has(this.pos) ? 'fixed' : 'ok';
    } else {
      this.errors++;
      // Several wrong tries at one spot are one mistake as far as the key is concerned.
      if (!this.missed.has(this.pos)) { stat.n++; stat.err++; this.missed.add(this.pos); }
      this.marks[this.pos] = 'bad';
      if (this.mode === 'stop') return 'wrong';
    }
    this.pos++;
    if (this.pos === this.chars.length) this.done = true;
    return right ? 'right' : 'wrong';
  }

  backspace() {
    if (this.done || this.mode === 'stop' || this.pos === 0) return false;
    this.pos--;
    this.marks[this.pos] = '';
    return true;
  }

  result(now = this.last) {
    const ms = this.elapsed(now);
    const correct = this.marks.slice(0, this.pos).filter((m) => m !== 'bad').length;
    // The clock starts with the first key, so that key has no measured time of its own.
    const timed = this.limitMs ? correct : Math.max(0, correct - 1);
    return {
      wpm: ms >= 500 ? timed / 5 / (ms / 60000) : 0,
      accuracy: this.keystrokes ? (this.keystrokes - this.errors) / this.keystrokes : 1,
      ms, correct, errors: this.errors, keystrokes: this.keystrokes,
    };
  }
}

/** What each rating needs. `target` is the user's goal speed scaled by the lesson's pace. */
export function ratingSteps(target) {
  return [
    { accuracy: 0.9, wpm: 0 },
    { accuracy: 0.95, wpm: Math.round(target * 0.75) },
    { accuracy: 0.97, wpm: Math.round(target) },
  ];
}

/** 0 to 3 bananas. */
export function rate(result, target) {
  let bananas = 0;
  for (const step of ratingSteps(target)) {
    if (result.accuracy >= step.accuracy && result.wpm >= step.wpm) bananas++;
    else break;
  }
  return bananas;
}

/** Adds a session's per-key numbers to the running totals, fading old data so progress shows. */
export function mergeKeyStats(total, session) {
  for (const [char, s] of Object.entries(session)) {
    const t = (total[char] ||= { n: 0, err: 0, ms: 0, tn: 0 });
    for (const field of ['n', 'err', 'ms', 'tn']) t[field] = Math.round(t[field] + s[field]);
    if (t.n > 300) for (const field of ['n', 'err', 'ms', 'tn']) t[field] = Math.round(t[field] / 2);
  }
  return total;
}

const dayKey = (time) => { const d = new Date(time); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

/** Days in a row with practice, counting back from today (or yesterday, if today is still open). */
export function streak(history, now = Date.now()) {
  const days = new Set(history.map((h) => dayKey(h.t)));
  const day = new Date(now);
  if (!days.has(dayKey(day))) day.setDate(day.getDate() - 1);
  let count = 0;
  while (days.has(dayKey(day))) { count++; day.setDate(day.getDate() - 1); }
  return count;
}

export function minutesToday(history, now = Date.now()) {
  return history.filter((h) => dayKey(h.t) === dayKey(now)).reduce((sum, h) => sum + h.ms, 0) / 60000;
}
