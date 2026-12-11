import { useBank } from '../lib/bank';
import type { Question } from '../lib/types';

interface Props {
  selected: string[];
  onChange: (ids: string[]) => void;
  pool: Question[];
}

/** Empty selection means "all topics". */
export function TopicFilter({ selected, onChange, pool }: Props) {
  const { topics } = useBank();
  const counts = new Map<string, number>();
  pool.forEach((q) => counts.set(q.topic, (counts.get(q.topic) ?? 0) + 1));
  const visible = topics.filter((t) => counts.get(t.id));
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <div className="topic-filter" role="group" aria-label="Topic filter">
      <button className={`tchip ${selected.length === 0 ? 'on' : ''}`} onClick={() => onChange([])}>
        All topics <small>{pool.length}</small>
      </button>
      {visible.map((t) => (
        <button key={t.id} className={`tchip ${selected.includes(t.id) ? 'on' : ''}`} onClick={() => toggle(t.id)}>
          {t.name} <small>{counts.get(t.id)}</small>
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string | number>({
  value, options, onChange, label,
}: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.v)} role="radio" aria-checked={value === o.v} className={value === o.v ? 'on' : ''} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function filterPool(pool: Question[], topics: string[], diff: number) {
  return pool.filter((q) => (topics.length === 0 || topics.includes(q.topic)) && (diff === 0 || q.difficulty === diff));
}
