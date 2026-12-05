import Link from 'next/link';
import { IcArq } from './ui';
import { rota, dm, wa, aberta, hojeISO } from '@/lib/regras';
export default function LeadItem({ l, extra, arquivar }) {
  const r = rota(l.faixa), venc = aberta(l) && l.proximo_followup && l.proximo_followup <= hojeISO();
  return (<div className="row">
    <Link href={'/leads/ficha?id=' + l.id} style={{ flex: 1, minWidth: 0, textDecoration: 'none', display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><span className="b">{l.delivery}</span><span className={'tag' + (r === 'Gestão' ? ' g' : r === 'Raio-X' ? ' r' : '')}>{r ? 'Rota ' + r : 'Sem faixa'}</span></span>
      <span className="mute">{l.contato} · {l.cidade || '—'} · {l.canal_origem}</span></Link>
    <span className={venc ? 'late' : 'mute'}>{extra || (l.etapa === 'Pausado' ? 'retomar ' + dm(l.retomar_em) : l.proximo_followup ? 'follow-up ' + dm(l.proximo_followup) : '')}</span>
    <a className="btn" href={wa(l.whatsapp)} target="_blank">WhatsApp</a>{arquivar && <button className="btn ic" title="Arquivar" aria-label="Arquivar" onClick={arquivar}><IcArq /></button>}
  </div>);
}
