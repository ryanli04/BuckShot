import katex from 'katex';
import { Fragment, useMemo } from 'react';

function renderTex(tex: string, display: boolean) {
  try {
    return katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore' });
  } catch {
    return tex;
  }
}

export function Tex({ tex, display = false }: { tex: string; display?: boolean }) {
  const html = useMemo(() => renderTex(tex, display), [tex, display]);
  return <span className={display ? 'tex-block' : 'tex'} dangerouslySetInnerHTML={{ __html: html }} />;
}

function inline(text: string, keyBase: string) {
  // **bold** and `code`
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={keyBase + i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('`') && p.endsWith('`')) return <code key={keyBase + i}>{p.slice(1, -1)}</code>;
    return <Fragment key={keyBase + i}>{p}</Fragment>;
  });
}

const BULLET = /^\s*(?:[-•*]|\d+[.)])\s+/;

/** Plain text with $inline$ / $$display$$ LaTeX, **bold**, `code`, newlines, and "- " / "1." list lines. */
export function Rich({ text, className }: { text: string; className?: string }) {
  if (!text.split('\n').some((l) => BULLET.test(l))) return <RichInline text={text} className={className} />;
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const line of text.split('\n')) {
    const list = BULLET.test(line);
    const last = blocks[blocks.length - 1];
    if (last && last.list === list) last.lines.push(list ? line.replace(BULLET, '') : line);
    else blocks.push({ list, lines: [list ? line.replace(BULLET, '') : line] });
  }
  return (
    <span className={className}>
      {blocks.map((b, i) =>
        b.list ? (
          <ul key={i} className="rich-list">{b.lines.map((l, k) => <li key={k}><RichInline text={l} /></li>)}</ul>
        ) : (
          <RichInline key={i} text={b.lines.join('\n').replace(/^\n+|\n+$/g, '')} />
        ),
      )}
    </span>
  );
}

function RichInline({ text, className }: { text: string; className?: string }) {
  const nodes = useMemo(() => {
    const out: JSX.Element[] = [];
    const re = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\)/g;
    let last = 0;
    let m: RegExpExecArray | null;
    let k = 0;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push(<Fragment key={k++}>{lines(text.slice(last, m.index), `t${k}`)}</Fragment>);
      const disp = m[1] ?? m[2];
      if (disp !== undefined) out.push(<Tex key={k++} tex={disp} display />);
      else out.push(<Tex key={k++} tex={(m[3] ?? m[4])!} />);
      last = re.lastIndex;
    }
    if (last < text.length) out.push(<Fragment key={k++}>{lines(text.slice(last), `t${k}`)}</Fragment>);
    return out;
  }, [text]);
  return <span className={className}>{nodes}</span>;
}

function lines(s: string, key: string) {
  const ls = s.split('\n');
  return ls.map((l, i) => (
    <Fragment key={key + i}>
      {inline(l, `${key}-${i}-`)}
      {i < ls.length - 1 && <br />}
    </Fragment>
  ));
}
