import type { Question } from './types';

const SI: Record<string, number> = {
  f: 1e-15, p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, 'μ': 1e-6, m: 1e-3,
  k: 1e3, K: 1e3, M: 1e6, G: 1e9,
};

const DEFAULT_REL_TOL = 0.02;

function normalizeUnit(s: string) {
  return s.replace(/\s+/g, '').replace(/ohms?/gi, 'Ω').replace(/μ/g, 'µ');
}

/** Base units that may carry an SI prefix in a question's `units` (e.g. kΩ, mA, µs, MHz, kWh). */
const BASE_UNITS = new Set(['Ω', 'A', 'V', 'W', 'Wh', 's', 'S/s', 'Hz', 'F', 'H', 'C', 'J', 'S', 'g']);

function splitUnits(units: string) {
  const full = normalizeUnit(units);
  const m = full.match(/^([pnuµmkMG])(.+)$/);
  if (m && BASE_UNITS.has(m[2])) return { full, base: m[2], mult: SI[m[1]] };
  return { full, base: full, mult: 1 };
}

const endsWithCI = (s: string, suffix: string) =>
  !!suffix && s.length > suffix.length && s.toLowerCase().endsWith(suffix.toLowerCase());

/** "4.7" → {v: 4.7}, "4.7k" / "4k7" → {v: 4700, prefixed: true}. */
function parsePrefixed(s: string): { v: number; prefixed: boolean } | null {
  const rkm = s.match(/^(-?\d+)([pnuµmkKMG])(\d+)$/);
  if (rkm) return { v: parseFloat(`${rkm[1]}.${rkm[3]}`) * SI[rkm[2]], prefixed: true };
  const m = s.match(/^([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)([pnuµmkKMGf])?$/);
  if (!m) return null;
  const v = parseFloat(m[1]);
  if (Number.isNaN(v)) return null;
  if (!m[2]) return { v, prefixed: false };
  return { v: v * SI[m[2]], prefixed: true };
}

/**
 * Parse a numeric answer typed by the user and return it expressed in `units`.
 * With units "kΩ": "4.7", "4.7k", "4k7", "4700 Ω", "4.7 kohm" all give 4.7.
 * With units "mA": "5", "5m", "0.005 A", "5 mA" all give 5.
 */
export function parseNumeric(raw: string, units?: string): number | null {
  const s = normalizeUnit(raw.trim()).replace(/,/g, '');
  if (!s) return null;
  const u = units ? splitUnits(units) : { full: '', base: '', mult: 1 };

  if (endsWithCI(s, u.full)) {
    const p = parsePrefixed(s.slice(0, s.length - u.full.length));
    return p ? p.v : null;
  }
  if (u.mult !== 1 && endsWithCI(s, u.base)) {
    const p = parsePrefixed(s.slice(0, s.length - u.base.length));
    return p ? p.v / u.mult : null;
  }
  const p = parsePrefixed(s);
  if (!p) return null;
  return p.prefixed ? p.v / u.mult : p.v;
}

export function toleranceFor(q: Question): { kind: 'rel' | 'abs'; value: number } {
  const t = q.tolerance;
  if (t === undefined || t === null || t === '') return { kind: 'rel', value: DEFAULT_REL_TOL };
  if (typeof t === 'number') return { kind: 'rel', value: t };
  const s = String(t).trim();
  if (s.endsWith('%')) return { kind: 'rel', value: parseFloat(s) / 100 };
  const abs = s.replace(/^abs:|^±|^\+\/-/, '');
  const v = parseFloat(abs);
  if (Number.isNaN(v)) return { kind: 'rel', value: DEFAULT_REL_TOL };
  return s === abs ? { kind: 'rel', value: v } : { kind: 'abs', value: v };
}

export function expectedNumeric(q: Question): number | null {
  if (typeof q.answer === 'number') return q.answer;
  if (typeof q.answer === 'string') return parseNumeric(q.answer, q.units);
  return null;
}

export function checkNumeric(q: Question, raw: string): boolean {
  const got = parseNumeric(raw, q.units);
  const want = expectedNumeric(q);
  if (got === null || want === null) return false;
  const tol = toleranceFor(q);
  if (tol.kind === 'abs') return Math.abs(got - want) <= tol.value + 1e-12;
  if (want === 0) return Math.abs(got) <= 1e-9;
  return Math.abs(got - want) <= Math.abs(want) * tol.value + 1e-12;
}

export function isExact(q: Question): boolean {
  const t = toleranceFor(q);
  return t.value === 0;
}

export function toleranceLabel(q: Question): string {
  const t = toleranceFor(q);
  return t.kind === 'rel' ? `±${+(t.value * 100).toFixed(2)}%` : `±${t.value}${q.units ? ' ' + q.units : ''}`;
}

export function scoreFor(difficulty: number, msTaken: number, combo: number): number {
  const base = 100 * difficulty;
  const speed = Math.max(0, Math.round(50 * (1 - msTaken / 30000)));
  const mult = 1 + Math.min(combo, 10) * 0.1;
  return Math.round((base + speed) * mult);
}
