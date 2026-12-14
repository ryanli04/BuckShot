import { Rich } from './Rich';

export function CommonMistake({ text }: { text?: string }) {
  const note = text?.trim();
  if (!note) return null;
  return (
    <aside className="mistake" aria-label="Common mistake">
      <h5><span className="mistake-icon" aria-hidden="true">!</span>Common mistake</h5>
      <Rich text={note} />
    </aside>
  );
}
