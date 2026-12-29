import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderStylesheet } from '../src/ui/styles.ts';


function rule(css: string, selector: string): string {
  const start = css.includes(selector + '{') ? css.indexOf(selector + '{') : css.indexOf(selector.trim() + ' {');
  assert.notEqual(start, -1, 'Missing CSS rule: ' + selector);
  const end = css.indexOf('}', start);
  return css.slice(start + selector.length + 1, end);
}


describe('module header layout', () => {
  it('keeps the module header in normal flow so scrolling cannot put it over content', () => {
    const css = renderStylesheet();
    const top = rule(css, ".topbar ");
    assert.ok(/position:\s*relative/.test(top));
    assert.ok(!top.includes('sticky'));
  });

});
