import { STATUS_CLIENTE, PLATAFORMAS, FRENTES, DIAS_OP } from '@/lib/regras';
export const camposCliente = (ps, listas = {}) => [{ k: 'nome', l: 'Nome *', req: true }, { k: 'status', l: 'Status *', tipo: 'select', req: true, op: STATUS_CLIENTE },
  { k: 'status_motivo', l: 'Motivo do status', se: (v) => ['Em risco', 'Pausado', 'Encerrado', 'Em renovação'].includes(v.status) },
  { k: 'contato_nome', l: 'Contato (dono)' }, { k: 'contato_whatsapp', l: 'WhatsApp' }, { k: 'cidade', l: 'Cidade' }, { k: 'segmento', l: 'Segmento', tipo: 'select', op: listas.segmento || [] },
  { k: 'plataforma_pedido', l: 'Sistema de pedidos', tipo: 'select', op: PLATAFORMAS }, { k: 'instagram', l: 'Instagram (@)' }, { k: 'conta_anuncios', l: 'Conta de anúncios (ID)' },
  { k: 'link_google', l: 'Google Meu Negócio (link)' }, { k: 'link_cardapio', l: 'Cardápio online (link)' }, { k: 'horario_funcionamento', l: 'Horário de funcionamento' },
  { k: 'dia_fechamento', l: 'Fecha (dia sem abrir)', tipo: 'select', op: DIAS_OP, num: true }, { k: 'dia_bloco', l: 'Dia do bloco de entrega', tipo: 'select', op: DIAS_OP, num: true },
  { k: 'horario_bloco_terca', l: 'Horário do bloco', tipo: 'time' }, { k: 'janela_captacao', l: 'Janela de captação' },
  { k: 'responsavel', l: 'Responsável', tipo: 'select', op: ps.map((p) => [p.id, p.nome]) }, { k: 'cor_hue', l: 'Cor (0–360)', tipo: 'number' },
  { k: 'servicos', l: 'Serviços contratados', tipo: 'multi', op: FRENTES }, { k: 'restricoes', l: 'Restrições (nunca fazer)', tipo: 'textarea' },
  { k: 'escopo_fora', l: 'Fora do escopo', tipo: 'textarea' }, { k: 'observacao', l: 'Observações', tipo: 'textarea' }];
