import test from 'node:test';
import assert from 'node:assert/strict';
import { seg, hm, hms, relogio, mmss, restante, estourou, deveTocar, vigiar, variacao, pctTxt, manchete, paraLocal, deLocal, soma, grupoDe, ehFoco, diaDe } from '../lib/tempo.js';

const T0 = Date.parse('2026-12-07T16:00:00.000Z');
const sessao = (extra = {}) => ({ inicio: new Date(T0).toISOString(), fim: null, ...extra });

test('duração de sessão em andamento e finalizada', () => {
  assert.equal(seg(sessao(), T0 + 90_000), 90);
  assert.equal(seg(sessao({ fim: new Date(T0 + 3_600_000).toISOString() }), T0 + 99_999_999), 3600);
  assert.equal(seg(sessao(), T0 - 5000), 0); // relógio do aparelho atrasado nunca dá negativo
});
test('formatação do relógio', () => {
  assert.equal(hms(3725), '01:02:05'); assert.equal(hm(3725), '1h 02'); assert.equal(hm(0), '0h 00');
  assert.equal(relogio(-312), '+00:05:12'); assert.equal(mmss(61), '01:01'); assert.equal(mmss(3600), '1:00:00'); assert.equal(mmss(-65), '+01:05');
});
test('timer regressivo: restante, estouro e alarme', () => {
  const s = sessao({ limite_seg: 3600 });
  assert.equal(restante(s, T0), 3600); assert.equal(restante(s, T0 + 1_800_000), 1800);
  assert.equal(estourou(s, T0 + 3_599_000), false); assert.equal(estourou(s, T0 + 3_600_000), true);
  assert.equal(restante(s, T0 + 3_900_000), -300);
  assert.equal(deveTocar(s, T0 + 3_600_000, false), true); assert.equal(deveTocar(s, T0 + 3_600_000, true), false);
  assert.equal(restante(sessao(), T0), null); assert.equal(estourou(sessao(), T0 + 1e9), false); // cronômetro livre nunca toca
});
test('estender o limite (+5 min) adia o alarme', () => {
  const s = sessao({ limite_seg: 3600 }); const depois = { ...s, limite_seg: 3600 + 300 };
  assert.equal(deveTocar(s, T0 + 3_700_000, false), true); assert.equal(deveTocar(depois, T0 + 3_700_000, false), false); assert.equal(deveTocar(depois, T0 + 3_900_000, false), true);
});
test('vigia com relógio simulado: 1 tick por segundo e alarme uma única vez', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: T0 });
  const s = sessao({ limite_seg: 10 }); const ticks = []; let tocou = 0;
  const parar = vigiar(s, { agora: () => Date.now(), aoTick: (n) => ticks.push(restante(s, n)), aoZerar: () => tocou++ });
  t.mock.timers.tick(9000); assert.equal(tocou, 0); assert.equal(ticks.at(-1), 1);
  t.mock.timers.tick(1000); assert.equal(tocou, 1); assert.equal(ticks.at(-1), 0);
  t.mock.timers.tick(30_000); assert.equal(tocou, 1); assert.equal(ticks.at(-1), -30); // continua contando o estouro, sem tocar de novo
  parar(); const n = ticks.length; t.mock.timers.tick(5000); assert.equal(ticks.length, n);
});
test('aba em segundo plano: ticks perdidos não atrasam o relógio', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: T0 });
  const s = sessao({ limite_seg: 600 }); let ultimo = null; let tocou = 0;
  vigiar(s, { agora: () => Date.now(), aoTick: (n) => (ultimo = seg(s, n)), aoZerar: () => tocou++ });
  Date.now = Date.now; t.mock.timers.setTime(T0 + 601_000); // navegador "congelou" a aba e voltou 10 min depois
  t.mock.timers.tick(1000); assert.equal(ultimo, 602); assert.equal(tocou, 1);
});
test('já tocou antes (ack): não toca de novo ao recarregar', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: T0 + 4_000_000 });
  let tocou = 0; vigiar(sessao({ limite_seg: 3600 }), { agora: () => Date.now(), aoZerar: () => tocou++, jaZerou: true }); t.mock.timers.tick(5000); assert.equal(tocou, 0);
});
test('vigia em tempo REAL (3 s): conta certo e toca no momento certo', async () => {
  const ini = Date.now(); const s = { inicio: new Date(ini).toISOString(), fim: null, limite_seg: 3 }; const ticks = []; let tocouEm = null;
  const parar = vigiar(s, { aoTick: (n) => ticks.push(restante(s, n)), aoZerar: (n) => (tocouEm = n - ini) });
  await new Promise((r) => setTimeout(r, 4300)); parar();
  assert.ok(tocouEm >= 2900 && tocouEm <= 3300, 'tocou em ' + tocouEm + ' ms'); assert.ok(ticks.length >= 4 && ticks.length <= 6, 'ticks ' + ticks.length);
  assert.ok(ticks.some((x) => x === 2) && ticks.some((x) => x === 0), JSON.stringify(ticks));
});
test('fuso e registro manual (America/Sao_Paulo, sem horário de verão)', () => {
  const iso = '2026-12-07T16:30:00.000Z'; assert.equal(paraLocal(iso), '2026-12-07T13:30'); assert.equal(deLocal('2026-12-07T13:30'), iso);
  assert.equal(diaDe('2026-12-08T02:30:00.000Z'), '2026-12-07'); // 23h30 em SP ainda é dia 07
});
test('somas, grupos e foco', () => {
  const a = { inicio: new Date(T0).toISOString(), fim: new Date(T0 + 3600e3).toISOString(), tipo: 'entrega', cliente_id: 'c1' }, b = { inicio: new Date(T0).toISOString(), fim: new Date(T0 + 1800e3).toISOString(), tipo: 'estrutura' };
  assert.equal(soma([a, b]), 5400); assert.equal(soma([a, b], (x) => ehFoco(x.tipo)), 3600);
  assert.equal(grupoDe(a), 'Clientes'); assert.equal(grupoDe(b), 'Estrutura'); assert.equal(grupoDe({ tipo: 'prospeccao' }), 'Prospecção');
});
test('variação e manchete da revisão', () => {
  assert.equal(variacao(150, 100), 50); assert.equal(variacao(5, 0), null); assert.equal(pctTxt(37), '+37,0%'); assert.equal(pctTxt(-4.6), '−4,6%'); assert.equal(pctTxt(null), '—');
  assert.equal(manchete(137, 100), 'Semana forte'); assert.equal(manchete(103, 100), 'Semana estável'); assert.equal(manchete(80, 100), 'Semana leve'); assert.equal(manchete(10, 0), 'Semana registrada');
});
import { pausada, pausarPatch, retomarPatch, finalizarPatch, seg as segP } from '../lib/tempo.js';
test('pausa congela o tempo e retomar continua sem finalizar', () => {
  const t0 = Date.parse('2026-12-10T10:00:00Z'); let s = { inicio: new Date(t0).toISOString(), fim: null, pausado_em: null, pausa_seg: 0 };
  assert.equal(segP(s, t0 + 600e3), 600);
  s = { ...s, ...pausarPatch(t0 + 600e3) }; assert.ok(pausada(s)); assert.equal(segP(s, t0 + 3600e3), 600, 'congelado durante a pausa');
  s = { ...s, ...retomarPatch(s, t0 + 1800e3) }; assert.ok(!pausada(s)); assert.equal(s.fim, null); assert.equal(s.pausa_seg, 1200);
  assert.equal(segP(s, t0 + 1860e3), 660, 'volta a contar de onde parou (600 + 60)');
});
test('finalizar sessão pausada encerra no momento da pausa', () => {
  const t0 = Date.parse('2026-12-10T10:00:00Z'); const s = { inicio: new Date(t0).toISOString(), fim: null, ...pausarPatch(t0 + 300e3), pausa_seg: 0 };
  const f = { ...s, ...finalizarPatch(s, t0 + 9000e3) }; assert.equal(f.pausado_em, null); assert.equal(segP(f), 300);
});
test('timer regressivo não zera durante a pausa', () => {
  const t0 = Date.parse('2026-12-10T10:00:00Z'); const s = { inicio: new Date(t0).toISOString(), fim: null, limite_seg: 600, ...pausarPatch(t0 + 590e3), pausa_seg: 0 };
  assert.equal(restante(s, t0 + 7200e3), 10); assert.equal(estourou(s, t0 + 7200e3), false);
});
