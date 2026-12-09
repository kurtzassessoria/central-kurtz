import test from 'node:test'; import assert from 'node:assert/strict';
import { blocos, inline } from '../lib/markdown.js';
test('negrito e itálico', () => assert.deepEqual(inline('a **b** c *d* e'), [{t:'x',v:'a '},{t:'b',v:'b'},{t:'x',v:' c '},{t:'i',v:'d'},{t:'x',v:' e'}]));
test('títulos sem símbolos', () => { const b = blocos('# A\n## B\n### C'); assert.deepEqual(b.map((x) => [x.t, x.n, x.v]), [['h',1,'A'],['h',2,'B'],['h',3,'C']]); });
test('listas com "- " e sem checkbox', () => { const b = blocos('- um\n- **dois**\n\ntexto'); assert.equal(b[0].t, 'ul'); assert.deepEqual(b[0].itens, ['um','**dois**']); assert.equal(b[1].t, 'p'); });
test('parágrafos e quebras de linha preservados', () => { const b = blocos('l1\nl2\n\nl3'); assert.deepEqual(b.map((x) => x.linhas), [['l1','l2'],['l3']]); });
test('lista interrompida por parágrafo abre nova lista', () => assert.equal(blocos('- a\nx\n- b').length, 3));
test('vazio e nulo', () => { assert.deepEqual(blocos(''), []); assert.deepEqual(blocos(null), []); });
test('asterisco solto não vira itálico', () => assert.deepEqual(inline('2 * 3 * 4'), [{t:'x',v:'2 * 3 * 4'}]));
