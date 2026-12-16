import test from 'node:test'; import assert from 'node:assert/strict';
import { mdParaHtml } from '../lib/rico.js';
test('md -> html do editor', () => {
  const h = mdParaHtml('**Abertura:** oi\n\n- a\n- *b*\n## T\nlinha <x>');
  assert.equal(h, '<div><strong>Abertura:</strong> oi</div><div><br></div><ul><li>a</li><li><em>b</em></li></ul><h2>T</h2><div>linha &lt;x&gt;</div>');
  assert.equal(mdParaHtml(''), '<div><br></div>');
});
