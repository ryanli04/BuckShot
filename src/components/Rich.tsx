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
const FENCE = /```([^\n`]*)\n([\s\S]*?)\n?```/g;

const PY_KEYWORDS = 'def|class|return|if|elif|else|for|while|in|not|and|or|is|None|True|False|import|from|as|with|try|except|finally|raise|lambda|yield|pass|break|continue|global|nonlocal|async|await|del|assert';
const PY_BUILTINS = 'print|len|range|enumerate|zip|sorted|sum|min|max|abs|int|float|str|list|dict|set|tuple|open|isinstance|super|map|filter|any|all|round';
const PY_TOKEN = new RegExp(
  `(#.*$)|([rbfu]*"(?:[^"\\\\]|\\\\.)*"|[rbfu]*'(?:[^'\\\\]|\\\\.)*')|(@[\\w.]+)|\\b(${PY_KEYWORDS})\\b|\\b(${PY_BUILTINS})(?=\\()|\\b(\\d+(?:\\.\\d+)?(?:e-?\\d+)?)\\b`,
  'g',
);
const TOKEN_CLASS = ['', 'tok-com', 'tok-str', 'tok-dec', 'tok-kw', 'tok-fn', 'tok-num'];

/** Light, line-local Python highlighting; anything it doesn't recognise stays plain text. */
export function highlightPython(line: string) {
  const out: (string | JSX.Element)[] = [];
  let last = 0;
  for (const m of line.matchAll(PY_TOKEN)) {
    if (m.index! > last) out.push(line.slice(last, m.index));
    const g = m.findIndex((v, i) => i > 0 && v !== undefined);
    out.push(<span key={m.index} className={TOKEN_CLASS[g]}>{m[0]}</span>);
    last = m.index! + m[0].length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

/** ```lang [numbered] fences: monospace, indentation kept, scrolls sideways instead of wrapping. */
export function CodeBlock({ info, code }: { info: string; code: string }) {
  const [lang = '', ...flags] = info.trim().toLowerCase().split(/\s+/);
  const py = lang === 'python' || lang === 'py';
  const lines = code.replace(/\t/g, '    ').split('\n');
  return (
    <pre className={`code-block${flags.includes('numbered') ? ' numbered' : ''}`} data-lang={lang || undefined} tabIndex={0}>
      <code>
        {lines.map((l, i) => (
          <span key={i} className="code-line">{py ? highlightPython(l) : l}{i < lines.length - 1 ? '\n' : ''}</span>
        ))}
      </code>
    </pre>
  );
}

/** Rich text plus fenced code blocks; fences are split out first so code never goes through LaTeX or list parsing. */
export function Rich({ text, className }: { text: string; className?: string }) {
  if (!text.includes('```')) return <RichText text={text} className={className} />;
  const parts: JSX.Element[] = [];
  let last = 0;
  for (const m of text.matchAll(FENCE)) {
    const before = text.slice(last, m.index).replace(/^\n+|\n+$/g, '');
    if (before) parts.push(<RichText key={`t${last}`} text={before} />);
    parts.push(<CodeBlock key={`c${m.index}`} info={m[1]} code={m[2]} />);
    last = m.index! + m[0].length;
  }
  const rest = text.slice(last).replace(/^\n+|\n+$/g, '');
  if (rest) parts.push(<RichText key={`t${last}`} text={rest} />);
  return <span className={`rich-code${className ? ' ' + className : ''}`}>{parts}</span>;
}

function RichText({ text, className }: { text: string; className?: string }) {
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
