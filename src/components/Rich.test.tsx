import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Rich } from './Rich';

const html = (text: string) => renderToStaticMarkup(<Rich text={text} />);

describe('Rich fenced code blocks', () => {
  const src = 'What prints?\n```python numbered\ndef f(x):\n    # $not math$\n    - 1\n    return x * 2\n```\nPick one.';

  it('renders a monospace <pre> with indentation and numbered lines, text kept around it', () => {
    const out = html(src);
    expect(out).toMatch(/^<span class="rich-code"><span>What prints\?<\/span><pre class="code-block numbered" data-lang="python"/);
    expect(out).toContain('<span>Pick one.</span>');
    expect(out.match(/class="code-line"/g)).toHaveLength(4);
    expect(out).toContain('<span class="code-line">    <span class="tok-kw">return</span> x * <span class="tok-num">2</span></span>');
    expect(out).toContain('<span class="tok-kw">def</span> f(x):\n</span>');
  });

  it('keeps code away from LaTeX and list parsing', () => {
    const out = html(src);
    expect(out).not.toContain('katex');
    expect(out).not.toContain('rich-list');
    expect(out).toContain('<span class="tok-com"># $not math$</span>');
  });

  it('highlights keywords, strings, builtins and decorators only for Python', () => {
    const out = html('```py\n@attr.s\nprint(d.get("k", 0))\n```');
    expect(out).toContain('<span class="tok-dec">@attr.s</span>');
    expect(out).toContain('<span class="tok-fn">print</span>');
    expect(out).toContain('<span class="tok-str">&quot;k&quot;</span>');
    expect(html('```\nprint("x")\n```')).not.toContain('tok-');
  });

  it('leaves text without fences unchanged', () => {
    expect(html('Use `d.get(k)` and $V=IR$')).not.toContain('code-block');
  });
});
