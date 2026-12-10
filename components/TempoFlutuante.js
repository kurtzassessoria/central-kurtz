'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { q, sb } from '@/lib/db';
import { seg, restante, vigiar, mmss, tipoNome, pausada, pausarPatch, retomarPatch, finalizarPatch } from '@/lib/tempo';
import { tocarAlarme, pararAlarme, desbloquearAudio, notificar } from '@/lib/alarme';

// Bolha flutuante (canto inferior direito) com o timer em andamento: aparece em todas as telas.
// É também quem toca o alarme quando o timer regressivo zera, esteja você em qual aba da Central estiver.
const chaveAck = (s) => 'tempo-ack-' + s.id + '-' + s.limite_seg;
export default function TempoFlutuante({ me }) {
  const [r, setR] = useState(null); const [agora, setAgora] = useState(Date.now()); const [aberto, setAberto] = useState(false); const [alarme, setAlarme] = useState(false); const rr = useRef(null); rr.current = r;
  const ler = useCallback(async () => {
    if (!me?.id) return; const { data } = await sb().from('tempo_sessoes').select('id,inicio,tipo,projeto,atividade,limite_seg,pausado_em,pausa_seg,cliente:clientes(nome)').eq('usuario', me.id).is('fim', null).maybeSingle(); setR(data || null);
  }, [me?.id]);
  useEffect(() => { ler(); const a = setInterval(ler, 20000), b = () => ler(), v = () => document.visibilityState === 'visible' && ler();
    window.addEventListener('tempo:mudou', b); window.addEventListener('focus', b); document.addEventListener('visibilitychange', v); const u = () => desbloquearAudio(); window.addEventListener('pointerdown', u, { once: true });
    return () => { clearInterval(a); window.removeEventListener('tempo:mudou', b); window.removeEventListener('focus', b); document.removeEventListener('visibilitychange', v); }; }, [ler]);
  useEffect(() => {
    pararAlarme(); setAlarme(false); document.title = document.title.replace(/^⏰ /, ''); if (!r) return;
    const ack = () => { try { return localStorage.getItem(chaveAck(r)) === '1'; } catch { return false; } };
    return vigiar(r, { aoTick: (t) => { setAgora(t); }, jaZerou: ack(), aoZerar: () => { if (ack()) return; setAlarme(true); setAberto(true); tocarAlarme(); notificar('⏰ Tempo acabou', (r.cliente?.nome || r.projeto || tipoNome(r.tipo)) + ' — o timer zerou.'); } });
  }, [r?.id, r?.limite_seg, r?.pausado_em, r?.pausa_seg]); // eslint-disable-line
  useEffect(() => { if (!alarme) return; const t = setInterval(() => { document.title = document.title.startsWith('⏰ ') ? document.title.slice(2) : '⏰ ' + document.title; }, 900); return () => clearInterval(t); }, [alarme]);
  if (!r || me?.perfil === 'conteudo') return null;
  const dec = seg(r, agora), rest = restante(r, agora), estourado = rest != null && rest <= 0, mostra = rest != null ? mmss(rest) : mmss(dec), pct = rest != null ? Math.min(100, dec / r.limite_seg * 100) : null;
  const ciente = () => { try { localStorage.setItem(chaveAck(r), '1'); } catch {} pararAlarme(); setAlarme(false); };
  const parar = async () => { ciente(); await q(sb().from('tempo_sessoes').update(finalizarPatch(r)).eq('id', r.id)); setR(null); setAberto(false); window.dispatchEvent(new Event('tempo:mudou')); };
  const pausa = async () => { ciente(); const p = pausada(r) ? retomarPatch(r) : pausarPatch(); await q(sb().from('tempo_sessoes').update(p).eq('id', r.id)); setR({ ...r, ...p }); window.dispatchEvent(new Event('tempo:mudou')); };
  const mais = async (min) => { ciente(); const novo = r.limite_seg + min * 60; await q(sb().from('tempo_sessoes').update({ limite_seg: novo }).eq('id', r.id)); setR({ ...r, limite_seg: novo }); window.dispatchEvent(new Event('tempo:mudou')); };
  const nome = r.cliente?.nome || r.projeto || tipoNome(r.tipo);
  const C = 2 * Math.PI * 30;
  return (<div className={'tf' + (alarme ? ' alarme' : '')}>
    {aberto && <div className="tf-painel"><span className="rot">{pausada(r) ? '⏸ Pausado · ' : ''}{alarme ? '⏰ Tempo acabou!' : rest != null ? 'Timer regressivo' : 'Cronômetro'} · {tipoNome(r.tipo)}</span><b className="tf-nome">{nome}</b>{r.atividade && <span className="mute">{r.atividade}</span>}
      <span className="tf-grande">{mostra}</span>{rest != null && <span className="mute">{estourado ? 'passou do limite de ' + mmss(r.limite_seg) : 'de ' + mmss(r.limite_seg) + ' · decorrido ' + mmss(dec)}</span>}
      {alarme && <button className="btn pri" onClick={ciente}>Parar alarme</button>}
      {rest != null && <div className="tf-linha"><button className="btn" onClick={() => mais(5)}>+5 min</button><button className="btn" onClick={() => mais(15)}>+15 min</button></div>}
      <div className="tf-linha"><button className="btn" onClick={pausa}>{pausada(r) ? '▶ Retomar' : '⏸ Pausar'}</button><button className="btn" onClick={parar}>Finalizar</button></div><div className="tf-linha"><Link className="btn" href="/tempo" onClick={() => setAberto(false)}>Abrir Tempo</Link></div></div>}
    <button className="tf-bolha" onClick={() => { desbloquearAudio(); setAberto(!aberto); }} aria-label="Timer em andamento" title={nome}>
      <svg viewBox="0 0 68 68" width="68" height="68"><circle cx="34" cy="34" r="30" fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="5" />{pct != null && <circle cx="34" cy="34" r="30" fill="none" stroke={estourado ? '#fff' : '#F26A1B'} strokeWidth="5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} transform="rotate(-90 34 34)" />}</svg>
      <span className="tf-t"><i />{mostra}</span></button></div>);
}
