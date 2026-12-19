import test from 'node:test';
import assert from 'node:assert/strict';
import { SECOES, TODOS, gerarMd, respostaTexto, aplicarEdicao, percentual, contar, parecesenha, nomeArquivo, sugestoesHub, SENHA_OK } from '../lib/ficha.js';

const F = (k) => TODOS.find((f) => f.k === k);

test('17 blocos na ordem, incluindo 7b', () => {
  assert.deepEqual(SECOES.map((s) => s.id), ['0', '1', '2', '3', '4', '5', '6', '7', '7b', '8', '9', '10', '11', '12', '13', '14', '15', '16']);
  assert.equal(new Set(TODOS.map((f) => f.k)).size, TODOS.length, 'chaves únicas');
});
test('ficha em branco: tudo A DEFINIR e 0%', () => {
  const md = gerarMd({ nome: 'Dom Gourmet', atualizadoEm: '2026-12-19T12:00:00Z', versao: 1, resp: {} });
  assert.ok(md.startsWith('# FICHA TÉCNICA DE CONTEXTO · DOM GOURMET\n\nAssessoria Kurtz · Atualizada em: 19/12/2026 · Versão: 1\n\n## 0. Cabeçalho para os agentes\n\n- **Status no HUB:** A DEFINIR\n'));
  assert.equal(percentual({}), 0);
});
test('formato: títulos com linha em branco antes e depois, sem ---, sem colchetes, sem BOM', () => {
  const resp = { s4_diferencial: { v: 'linha 1\nlinha 2 [x] --- fim', e: 'preenchido' } };
  const md = gerarMd({ nome: 'X', atualizadoEm: '2026-12-19T12:00:00Z', versao: 3, resp });
  const L = md.split('\n');
  L.forEach((l, i) => { if (l.startsWith('## ')) { assert.equal(L[i - 1], ''); assert.equal(L[i + 1], ''); } });
  assert.ok(!md.includes('---') && !/[\[\]]/.test(md) && md.charCodeAt(0) !== 0xFEFF);
  assert.ok(md.includes('- **Diferencial em 3 linhas (por que compram deste restaurante):** linha 1 / linha 2 (x) — fim\n'));
  assert.ok(md.endsWith('\n\n'));
  // cada campo em uma linha; cada lista cercada de linhas em branco
  const blocos = md.split('\n\n').slice(2);
  assert.ok(blocos.length > 0);
  for (const l of L) if (l.startsWith('- ')) assert.match(l, /^- \*\*.+:\*\* .+$/);
});
test('estados: A DEFINIR, A CONFIRMAR: nota, Não se aplica', () => {
  assert.equal(respostaTexto(F('s1_grupo'), { e: 'na' }), 'Não se aplica');
  assert.equal(respostaTexto(F('s1_grupo'), { e: 'confirmar', n: 'ver com o dono', v: 'x' }), 'A CONFIRMAR: ver com o dono');
  assert.equal(respostaTexto(F('s1_grupo'), undefined), 'A DEFINIR');
  assert.equal(respostaTexto(F('s1_grupo'), { e: 'preenchido', v: 'Grupo Kurtz' }), 'Grupo Kurtz');
});
test('chips marcados + detalhe separados por ponto e vírgula; nota 4 de 5', () => {
  assert.equal(respostaTexto(F('s3_nao_faz'), { e: 'preenchido', o: ['Site', 'Impressão'], v: 'e flyer' }), 'Site; Impressão; e flyer');
  assert.equal(respostaTexto(F('s2_satisfacao'), { e: 'preenchido', r: '4', o: ['Some'], v: 'demora' }), '4 de 5; Some; demora');
  assert.equal(respostaTexto(F('s15_ler'), { e: 'preenchido', r: 'LIVRE' }), 'LIVRE');
});
test('dicas e sugestões não entram no .md', () => {
  const md = gerarMd({ nome: 'X', atualizadoEm: '2026-12-19T12:00:00Z', versao: 1, resp: {} });
  for (const f of TODOS) if (f.dica) assert.ok(!md.includes(f.dica.slice(0, 40)), f.k);
});
test('contagem: Preenchido e Não se aplica são completos', () => {
  const resp = { s1_nome: { e: 'preenchido', v: 'a' }, s1_grupo: { e: 'na' }, s1_instagram: { e: 'confirmar', v: 'b' }, s1_gmn: { e: 'definir' } };
  assert.equal(contar(resp, SECOES[1]).ok, 2);
  assert.equal(percentual(resp), Math.round(2 / TODOS.length * 100));
});
test('edição: digitar vira Preenchido, apagar volta a A definir, estado manual é respeitado', () => {
  let v = aplicarEdicao(undefined, { v: 'oi' }); assert.equal(v.e, 'preenchido');
  v = aplicarEdicao(v, { v: '' }); assert.equal(v.e, 'definir');
  v = aplicarEdicao({ v: 'x', e: 'confirmar' }, { v: 'xy' }); assert.equal(v.e, 'confirmar');
  assert.equal(aplicarEdicao({ v: 'x', h: true, e: 'preenchido' }, { v: 'y' }).h, undefined);
});
test('senha: nunca entra no .md', () => {
  assert.ok(parecesenha('Abc12345') && parecesenha('senha: 123') && parecesenha('minha#Senha9'));
  assert.ok(!parecesenha(SENHA_OK) && !parecesenha('Bitwarden') && !parecesenha('No cofre do Jeferson'));
  assert.equal(respostaTexto(F('s6_senhas'), { e: 'preenchido', v: 'Abc12345' }), SENHA_OK);
  assert.equal(respostaTexto(F('s6_senhas'), { e: 'preenchido', v: 'No Bitwarden' }), 'No Bitwarden');
});
test('nome do arquivo e sugestões do HUB', () => {
  assert.equal(nomeArquivo('Eskinão Lanches'), 'FICHA_ESKINAO_LANCHES_v2.md');
  const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const s = sugestoesHub({ c: { id: 'u1', nome: 'Pinerolo', status: 'Ativo', cidade: 'Penha', segmento: 'Pizzaria', canais_pedido: ['WhatsApp'], servicos: ['Tráfego'], dia_bloco: 2, horario_bloco_terca: '08:00:00' }, DIAS });
  assert.equal(s.s1_nome.v, 'Pinerolo'); assert.equal(s.s0_status.r, 'Ativo'); assert.equal(s.s1_local.v, 'Penha · Pizzaria'); assert.ok(!('s1_grupo' in s));
});
