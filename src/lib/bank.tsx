import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Bank, CheatSheet, Question, Topic } from './types';

const base = import.meta.env.BASE_URL;
export const dataUrl = (p: string) => `${base}data/${p.replace(/^\.?\//, '')}`;

/** Resolve an image filename (relative to data/images/) or pass through absolute URLs. */
export function imageUrl(p: string) {
  if (/^(https?:|data:)/.test(p)) return p;
  const clean = p.replace(/^\.?\//, '');
  return dataUrl(clean.startsWith('images/') ? clean : `images/${clean}`);
}

async function getJson<T>(file: string): Promise<T | null> {
  try {
    const r = await fetch(dataUrl(file), { cache: 'no-cache' });
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

function unwrap<T>(v: unknown, key: string): T[] {
  if (Array.isArray(v)) return v as T[];
  if (v && typeof v === 'object' && Array.isArray((v as Record<string, unknown>)[key])) {
    return (v as Record<string, T[]>)[key];
  }
  return [];
}

function prettify(id: string) {
  return id.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

const asNumber = (id: string | number) =>
  typeof id === 'number' ? id : /^\d+$/.test(id) ? parseInt(id, 10) : null;

interface BankCtx extends Bank {
  loading: boolean;
  topicName: (id: string) => string;
  /** Stable display number: the integer id. */
  numberOf: (q: Question) => number;
  byNumber: Map<number, Question>;
}

const Ctx = createContext<BankCtx | null>(null);

/**
 * Data layout (public/data/):
 *   topics.json            [{ id, name, description? }]  — order = display order
 *   questions/<topic>.json [Question, ...]               — one file per topic (may be [])
 *   cheatsheets.json       [CheatSheet, ...]
 *   images/                figures referenced by `image` / `choiceImages`
 */
export function BankProvider({ children }: { children: ReactNode }) {
  const [bank, setBank] = useState<Bank>({ questions: [], topics: [], cheatsheets: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [t, c] = await Promise.all([
        getJson<unknown>('topics.json'),
        getJson<unknown>('cheatsheets.json'),
      ]);
      let topics = unwrap<Topic | string>(t, 'topics').map((x) =>
        typeof x === 'string' ? { id: x, name: prettify(x) } : { ...x, name: x.name ?? prettify(x.id) },
      );
      const perTopic = await Promise.all(topics.map((tp) => getJson<unknown>(`questions/${tp.id}.json`)));
      const all = perTopic.flatMap((f) => unwrap<Question>(f, 'questions'));

      const seen = new Set<string>();
      const questions = all.filter((x) => {
        if (!x || !x.prompt || !x.type || seen.has(String(x.id))) return false;
        seen.add(String(x.id));
        return true;
      });
      const known = new Set(topics.map((x) => x.id));
      for (const q of questions) {
        if (!known.has(q.topic)) { known.add(q.topic); topics = [...topics, { id: q.topic, name: prettify(q.topic) }]; }
      }
      questions.sort((a, b) => (asNumber(a.id) ?? Infinity) - (asNumber(b.id) ?? Infinity));
      setBank({ questions, topics, cheatsheets: unwrap<CheatSheet>(c, 'cheatsheets') });
      setLoading(false);
    })();
  }, []);

  const value = useMemo<BankCtx>(() => {
    const names = new Map(bank.topics.map((t) => [t.id, t.name]));
    const nums = new Map<string, number>();
    let max = Math.max(0, ...bank.questions.map((q) => asNumber(q.id) ?? 0));
    for (const q of bank.questions) nums.set(String(q.id), asNumber(q.id) ?? ++max);
    const byNumber = new Map(bank.questions.map((q) => [nums.get(String(q.id))!, q]));
    return {
      ...bank,
      loading,
      byNumber,
      topicName: (id) => names.get(id) ?? prettify(id),
      numberOf: (q) => nums.get(String(q.id)) ?? 0,
    };
  }, [bank, loading]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBank() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useBank outside provider');
  return v;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
