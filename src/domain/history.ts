export interface History<T> {
  past: T[];
  present: T;
  future: T[];
}

export const HISTORY_LIMIT = 100;

export const initHistory = <T>(present: T): History<T> => ({ past: [], present, future: [] });

/** Neuer Zustand als eigener Rückgängig-Schritt. */
export function push<T>(h: History<T>, next: T): History<T> {
  if (next === h.present) return h;
  return {
    past: [...h.past, h.present].slice(-HISTORY_LIMIT),
    present: next,
    future: [],
  };
}

/** Zwischenstand während eines Pinselstrichs, ohne Rückgängig-Schritt. */
export const preview = <T>(h: History<T>, next: T): History<T> =>
  next === h.present ? h : { ...h, present: next };

/** Schließt einen Strich ab: `base` ist der Stand vor dem Strich. */
export function commit<T>(h: History<T>, base: T): History<T> {
  if (base === h.present) return h;
  return {
    past: [...h.past, base].slice(-HISTORY_LIMIT),
    present: h.present,
    future: [],
  };
}

export function undo<T>(h: History<T>): History<T> {
  if (!h.past.length) return h;
  return {
    past: h.past.slice(0, -1),
    present: h.past[h.past.length - 1],
    future: [h.present, ...h.future],
  };
}

export function redo<T>(h: History<T>): History<T> {
  if (!h.future.length) return h;
  return {
    past: [...h.past, h.present],
    present: h.future[0],
    future: h.future.slice(1),
  };
}
