import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CommonMistake } from './CommonMistake';

describe('CommonMistake', () => {
  it('renders nothing when the note is absent or blank', () => {
    for (const text of [undefined, '', '   \n']) expect(renderToStaticMarkup(<CommonMistake text={text} />)).toBe('');
  });

  it('renders a labelled callout with Rich text and KaTeX', () => {
    const html = renderToStaticMarkup(<CommonMistake text={'Answering **5 V**, the final value, instead of $5(1-e^{-1})$.'} />);
    expect(html).toContain('class="mistake"');
    expect(html).toContain('Common mistake');
    expect(html).toContain('<strong>5 V</strong>');
    expect(html).toContain('class="katex"');
  });
});
