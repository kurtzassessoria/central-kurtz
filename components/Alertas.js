'use client';
import Link from 'next/link';
import { q, sb, otimista } from '@/lib/db';
import { Vazio } from './ui';
import { SINAL_COR, SINAL_NOME } from '@/lib/alertas';
// Lista de alertas com ação direta e "Dispensar" (grava em alertas_vistos). d = useCarga com k_vistos.
export function ListaAlertas({ d, alertas, limite = 8, nome = true }) {
  const dispensar = (a) => otimista(d, (x) => ({ k_vistos: [...(x.k_vistos || []), { chave: a.k }] }), q(sb().from('alertas_vistos').insert({ chave: a.k, cliente_id: a.c })));
  if (!alertas.length) return <Vazio>Nenhum alerta aberto.</Vazio>;
  return (<>{alertas.slice(0, limite).map((a) => <div key={a.k} className="row">
    <Etiqueta tipo={a.tipo} />
    <div style={{ flex: 1, minWidth: 0 }}>{nome && <b>{a.nome}</b>}{nome && ' · '}<span>{a.t}</span></div>
    <Link href={a.h} className={'btn' + (a.acao === 'Marcar' ? ' pri' : '')}>{a.acao}</Link>
    <button className="btn ic" title="Dispensar" aria-label="Dispensar" onClick={() => dispensar(a)}>✕</button></div>)}
    {alertas.length > limite && <span className="mute">+ {alertas.length - limite} alertas</span>}</>);
}
export const Etiqueta = ({ tipo, texto }) => <span className="tag" style={{ background: SINAL_COR[tipo]?.[0], color: SINAL_COR[tipo]?.[1] }}>{texto || SINAL_NOME[tipo]}</span>;
