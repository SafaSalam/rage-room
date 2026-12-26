// Damage total, combo and rage. Times are in milliseconds.

export const COMBO_WINDOW = 1700;
export const FRENZY_TIME = 7000;

export function createScore() {
  return { total: 0, broken: 0, combo: 0, bestCombo: 0, rage: 0, lastSmash: -Infinity, frenzyUntil: 0, frenzies: 0 };
}

export function multiplier(combo) {
  return Math.min(5, 1 + Math.floor(combo / 4));
}

export function inFrenzy(s, now) {
  return now < s.frenzyUntil;
}

// Returns the amount added to the bill.
export function smash(s, value, now) {
  s.combo = now - s.lastSmash <= COMBO_WINDOW ? s.combo + 1 : 1;
  s.lastSmash = now;
  s.bestCombo = Math.max(s.bestCombo, s.combo);
  s.broken++;
  const amount = value * multiplier(s.combo);
  s.total += amount;
  if (!inFrenzy(s, now)) {
    s.rage += 0.075;
    if (s.rage >= 1) {
      s.rage = 1;
      s.frenzyUntil = now + FRENZY_TIME;
      s.frenzies++;
    }
  }
  return amount;
}

// Let the rage drain away while the room is swept.
export function coolDown(s, dt) {
  s.frenzyUntil = 0;
  s.combo = 0;
  s.rage = Math.max(0, s.rage - dt * 0.0005);
}

export function tick(s, now, dt) {
  if (now - s.lastSmash > COMBO_WINDOW) s.combo = 0;
  if (s.frenzyUntil) {
    s.rage = Math.max(0, (s.frenzyUntil - now) / FRENZY_TIME);
    if (!inFrenzy(s, now)) s.frenzyUntil = 0;
  } else if (now - s.lastSmash > COMBO_WINDOW) {
    s.rage = Math.max(0, s.rage - dt * 0.00004);
  }
}
