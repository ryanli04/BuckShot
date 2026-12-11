import { useSyncExternalStore } from 'react';

const KEY = 'buckshot:v1';

export interface Attempt { seen: number; correct: number; last: boolean; lastAt: number }
export interface RunRecord {
  mode: 'classic' | 'endless';
  score: number;
  correct: number;
  total: number;
  topics: string[];
  at: number;
}
export interface DesignRecord { attempts: number; bestPct: number; lastPct: number; lastAt: number }

export interface Progress {
  attempts: Record<string, Attempt>;
  runs: RunRecord[];
  best: { classic: number; endless: number; endlessStreak: number; combo: number };
  streak: { current: number; best: number; lastDay: string | null };
  design: Record<string, DesignRecord>;
  settings: { sound: boolean; theme: 'dark' | 'light'; style: Style; crt: boolean; name: string };
  xp: number;
}

export type Style = 'arcade' | 'modern';

const empty = (): Progress => ({
  attempts: {},
  runs: [],
  best: { classic: 0, endless: 0, endlessStreak: 0, combo: 0 },
  streak: { current: 0, best: 0, lastDay: null },
  design: {},
  settings: { sound: true, theme: 'dark', style: 'arcade', crt: true, name: '' },
  xp: 0,
});

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const p = JSON.parse(raw);
    const e = empty();
    return { ...e, ...p, best: { ...e.best, ...p.best }, streak: { ...e.streak, ...p.streak }, settings: { ...e.settings, ...p.settings } };
  } catch {
    return empty();
  }
}

let state: Progress = load();
const listeners = new Set<() => void>();

function commit(next: Progress) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full / private mode */ }
  listeners.forEach((l) => l());
}

export function update(fn: (p: Progress) => Progress) {
  commit(fn(structuredClone(state)));
}

export function useProgress(): Progress {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => state,
  );
}

export const getProgress = () => state;

const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function touchStreak(p: Progress) {
  const today = dayKey();
  if (p.streak.lastDay === today) return;
  const y = new Date(); y.setDate(y.getDate() - 1);
  p.streak.current = p.streak.lastDay === dayKey(y) ? p.streak.current + 1 : 1;
  p.streak.best = Math.max(p.streak.best, p.streak.current);
  p.streak.lastDay = today;
}

export function recordAnswer(qid: string | number, correct: boolean, xp = 0) {
  update((p) => {
    const k = String(qid);
    const a = p.attempts[k] ?? { seen: 0, correct: 0, last: false, lastAt: 0 };
    a.seen += 1;
    if (correct) a.correct += 1;
    a.last = correct;
    a.lastAt = Date.now();
    p.attempts[k] = a;
    p.xp += xp;
    touchStreak(p);
    return p;
  });
}

export function recordRun(run: RunRecord, maxCombo: number, endlessStreak = 0) {
  update((p) => {
    p.runs = [run, ...p.runs].slice(0, 100);
    if (run.mode === 'classic') p.best.classic = Math.max(p.best.classic, run.score);
    else {
      p.best.endless = Math.max(p.best.endless, run.score);
      p.best.endlessStreak = Math.max(p.best.endlessStreak, endlessStreak);
    }
    p.best.combo = Math.max(p.best.combo, maxCombo);
    return p;
  });
}

export function recordDesign(qid: string | number, pct: number) {
  update((p) => {
    const k = String(qid);
    const d = p.design[k] ?? { attempts: 0, bestPct: 0, lastPct: 0, lastAt: 0 };
    d.attempts += 1;
    d.bestPct = Math.max(d.bestPct, pct);
    d.lastPct = pct;
    d.lastAt = Date.now();
    p.design[k] = d;
    p.xp += Math.round(pct * 2);
    touchStreak(p);
    return p;
  });
}

export function setSound(on: boolean) {
  update((p) => { p.settings.sound = on; return p; });
}

export function setTheme(theme: 'dark' | 'light') {
  update((p) => { p.settings.theme = theme; return p; });
}

export function setStyle(style: Style) {
  update((p) => { p.settings.style = style; return p; });
}

export function setCrt(on: boolean) {
  update((p) => { p.settings.crt = on; return p; });
}

export function setName(name: string) {
  update((p) => { p.settings.name = name.slice(0, 24); return p; });
}

export function resetProgress() {
  const { settings } = state;
  commit({ ...empty(), settings });
}

export function exportProgress(): string { return JSON.stringify(state, null, 2); }

export function importProgress(json: string) {
  const p = JSON.parse(json);
  if (typeof p !== 'object' || !p || !('attempts' in p)) throw new Error('Not a Buckshot save file');
  const e = empty();
  commit({ ...e, ...p, settings: { ...e.settings, ...p.settings } });
}

export function liveStreak(p: Progress): number {
  if (!p.streak.lastDay) return 0;
  const today = dayKey();
  const y = new Date(); y.setDate(y.getDate() - 1);
  return p.streak.lastDay === today || p.streak.lastDay === dayKey(y) ? p.streak.current : 0;
}
