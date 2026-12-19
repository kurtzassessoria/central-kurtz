// Ficha técnica do cliente: definição dos 17 blocos, contagem e geração do .md.
// Valor salvo por campo: { v: texto/detalhe, o: [opções marcadas], r: escolha única, e: estado, n: nota (A confirmar), h: veio do HUB }
// Estados: preenchido | definir (padrão) | confirmar | na

export const ESTADOS = [
  ['preenchido', 'Preenchido', '#11643A', '#DDF3E6'],
  ['definir', 'A definir', '#8A5A00', '#FFF0CC'],
  ['confirmar', 'A confirmar', '#B42318', '#FDE4E1'],
  ['na', 'Não se aplica', '#4B5563', '#ECEEF1'],
];

const AZUL = '#2F6FEB', VERDE = '#16884A', CINZA = '#6B7280', LARANJA = '#E8450A', ROXO = '#7C3AED', AMARELO = '#A16207', PRETO = '#16181D';

const T = (k, nome, x = {}) => ({ k, nome, tipo: 'texto', ...x });
const L = (k, nome, dica, x = {}) => ({ k, nome, tipo: 'longo', dica, ...x });
const C = (k, nome, opcoes, dica, x = {}) => ({ k, nome, tipo: 'chips', opcoes, dica, ...x });
const R = (k, nome, opcoes, dica, x = {}) => ({ k, nome, tipo: 'radio', opcoes, dica, ...x });
const A = (k, nome, sug, dica) => ({ k, nome, tipo: 'autonomia', sug, dica: 'Sugestão: ' + dica });

export const SECOES = [
  { id: '0', titulo: 'Cabeçalho para os agentes', cor: AZUL, campos: [
    R('s0_status', 'Status no HUB', ['Ativo', 'Onboarding', 'Em renovação', 'Em risco', 'Pausado', 'Encerrado']),
    T('s0_cliente_id', 'cliente_id no HUB (uuid)'),
    R('s0_tipo', 'Tipo (delivery, salão ou misto)', ['Delivery', 'Salão', 'Misto']),
    R('s0_kpi', 'KPI principal', ['Pedidos no cardápio', 'Conversas no WhatsApp']),
    T('s0_plataforma', 'Plataforma de pedidos e loja (CardápioWeb merchant, SAIPOS)'),
    T('s0_meta_conta', 'Conta de anúncios Meta (ID)'),
    T('s0_pagina_ig', 'Página e Instagram'),
    T('s0_pixel', 'Pixel ou dataset (ID)'),
    C('s0_agentes', 'Agentes autorizados (tráfego, cardápio, copy, GMN)', ['Tráfego', 'Cardápio', 'Copy', 'GMN'], 'Tráfego e GMN em todo cliente com anúncio; cardápio só se tem cardápio digital; copy em todos.'),
  ] },
  { id: '1', titulo: 'Identificação', hub: 'HUB: clientes', cor: AZUL, campos: [
    T('s1_nome', 'Nome fantasia'),
    T('s1_responsaveis', 'Responsáveis no cliente (nome, cargo, WhatsApp)'),
    T('s1_grupo', 'Grupo oficial (nome)'),
    C('s1_decide', 'Quem decide e quem aprova mensagens e valores', ['O dono decide e aprova tudo', 'O dono decide valores e o gerente aprova textos', 'Sócios aprovam juntos'], 'Se os sócios aprovam juntos, escreva em "Outro / detalhe" quem responde primeiro.'),
    T('s1_local', 'Cidade, bairro e segmento'),
    T('s1_instagram', 'Instagram'),
    T('s1_gmn', 'Google Meu Negócio (link)'),
    T('s1_cardapio', 'Link do cardápio digital'),
    L('s1_horario', 'Horário por dia, dia fechado e feriados', 'Liste dia por dia; diga se abre em feriado, véspera e datas como Natal e Ano Novo; diga se o horário muda no verão.'),
    T('s1_canais', 'Canais de pedido (cardápio próprio, WhatsApp, iFood, 99Food, salão)'),
    T('s1_kurtz', 'Responsável Kurtz, dia do bloco e reunião de alinhamento (dia e hora)'),
  ] },
  { id: '2', titulo: 'Contrato e comercial', hub: 'HUB: contratacoes, v_cliente_mrr', cor: AZUL, campos: [
    T('s2_prazo', 'Início, prazo, fim e renovação prevista'),
    T('s2_servicos', 'Serviços contratados'),
    T('s2_valor', 'Valor mensal e dia de cobrança'),
    T('s2_condicoes', 'Condições especiais (desconto, carência, bônus, multa)'),
    T('s2_renov', 'Histórico de renovação e reajuste'),
    R('s2_satisfacao', 'Satisfação percebida (1 a 5) e por quê', ['1', '2', '3', '4', '5'], 'Nota 1 a 2 = risco real; 3 = neutro; 4 a 5 = promotor.',
      { fmtR: (x) => x + ' de 5', chips: ['O dono acompanha resultado por número', 'O dono acompanha resultado por sensação', 'Elogia no grupo', 'Reclama no grupo', 'Responde rápido', 'Some', 'Já falou em cancelar', 'Já falou em preço'] }),
  ] },
  { id: '3', titulo: 'Escopo, restrições e aprovações', hub: 'HUB: servicos, restricoes, escopo_fora', cor: AZUL, campos: [
    T('s3_faz', 'O que a Kurtz FAZ'),
    C('s3_nao_faz', 'O que a Kurtz NÃO faz', ['iFood e 99Food', 'Entrega', 'Atendimento ao cliente final', 'Identidade visual', 'Site', 'Impressão', 'Verba de mídia', 'Publicação do orgânico do dia a dia']),
    C('s3_nunca', 'Nunca mostrar, dizer ou prometer (produto, cena, palavra, concorrente, preço)', ['Citar concorrente pelo nome', 'Preço ou promoção não confirmados', 'Prazo de entrega prometido', 'Elementos que o dono não quer em foto ou vídeo (cozinha, forno, equipe, fachada)', 'Palavras que o dono rejeita', 'Nada'], 'Escreva os detalhes em "Outro / detalhe".'),
    C('s3_aprovacoes', 'Aprovações obrigatórias do cliente antes de publicar ou alterar', ['Preço, promoção, cupom e condição', 'Foto ou vídeo com pessoas', 'Texto de resposta no Google', 'Qualquer mudança de cardápio'], 'Regra padrão Kurtz para preço, promoção, cupom e condição: aprovação escrita no grupo oficial.'),
  ] },
  { id: '4', titulo: 'Negócio e operação', cor: VERDE, campos: [
    L('s4_diferencial', 'Diferencial em 3 linhas (por que compram deste restaurante)', 'Como responder: 1) o que o restaurante é, em uma frase; 2) o que ninguém na região faz igual (receita, ingrediente, tamanho, atendimento, localização); 3) uma prova (nota no Google, tempo de casa, prêmio, quantidade de pedidos). Pergunte ao dono: "por que o cliente escolhe você e não o vizinho?"'),
    L('s4_campeoes', 'Produtos campeões (top 5) e de maior margem', 'Como responder: peça ao dono os 5 que mais saem e os 3 que mais dão lucro. Se ele não souber a margem, escreva NÃO SEI.'),
    C('s4_nao_empurrar', 'Produtos que NÃO devem ser empurrados', ['Baixa margem', 'Demora no preparo', 'Falta de insumo', 'Item sazonal', 'Item que só funciona no salão', 'Nenhum']),
    T('s4_ticket', 'Ticket médio (R$), fonte e data'),
    T('s4_margem', 'Margem ou CMV (se informado)'),
    L('s4_capacidade', 'Capacidade (pedidos por dia ou mesas), horários de pico, dias fortes e fracos', 'Como responder: quantos pedidos por hora a cozinha aguenta no pico; em que horário lota; quais dias são os mais fracos (esses viram dias de oferta).'),
    T('s4_entrega', 'Entrega (própria ou terceirizada, raio, taxa, tempo, bairros fora)'),
    T('s4_pagamento', 'Formas de pagamento e pedido mínimo'),
    C('s4_equipe', 'Equipe (WhatsApp, cardápio, posts)', ['Quem atende o WhatsApp e em quanto tempo responde', 'Quem mexe no cardápio digital', 'Quem grava vídeo ou posta no Instagram'], 'Escreva os nomes em "Outro / detalhe".'),
    C('s4_sazonalidade', 'Sazonalidade', ['Verão e férias escolares', 'Temporada de turismo local', 'Dia dos Namorados', 'Dia das Mães', 'Dia dos Pais', 'Dia das Crianças', 'Black Friday', 'Natal e Ano Novo', 'Carnaval', 'Festas ou eventos da cidade', 'Meses fracos e chuva']),
    L('s4_concorrentes', '3 concorrentes diretos (nome, @, diferença)', 'Como achar: busque o segmento no Google Maps num raio de 3 a 5 km; veja quem aparece na Biblioteca de Anúncios da Meta; pergunte ao dono quem ele teme. Anote em uma linha o que cada um faz de diferente.'),
  ] },
  { id: '5', titulo: 'Público e posicionamento', cor: VERDE, campos: [
    C('s5_cliente', 'Cliente típico', ['Família', 'Casal', 'Grupo de amigos', 'Turista', 'Trabalhador no almoço', 'Jovem de 18 a 30 anos', 'Morador do bairro'], 'Inclua a ocasião (fim de semana, depois do trabalho, comemoração).'),
    R('s5_tom', 'Tom de voz (emoji, gírias, formal ou não)', ['Formal e elegante, sem gírias, sem ou com pouco emoji', 'Descontraído e próximo, com 1 ou 2 emojis', 'Jovem e divertido, com gírias leves', 'Acolhedor e familiar'], 'Escolha uma e diga em "Outro / detalhe" se usa o nome do dono.'),
    L('s5_frases', 'Frases que o cliente aprova e que rejeita', 'Como responder: peça 2 ou 3 frases que o dono já usou e gostou (slogan, bordão); anote também palavras que ele não quer.'),
    T('s5_visual', 'Identidade visual (cores, logo, fontes) e link dos arquivos'),
    T('s5_banco', 'Banco de fotos e vídeos (qualidade e link)'),
  ] },
  { id: '6', titulo: 'Contas e acessos', hub: 'só ONDE e QUEM, nunca senhas', cor: CINZA, campos: [
    T('s6_meta', 'Meta (admin, BM, forma de pagamento)'),
    T('s6_cardapioweb', 'CardápioWeb e SAIPOS (quem acessa, leitura)'),
    T('s6_gmn', 'Google Meu Negócio (proprietário e e-mail com acesso)'),
    T('s6_outros', 'Site Analytics, WhatsApp Business e outros'),
    { k: 's6_senhas', nome: 'Senhas (ficam no HUB, só diga onde)', tipo: 'senha' },
    T('s6_pendencia', 'Pendência de acesso'),
  ] },
  { id: '7', titulo: 'Tráfego pago', hub: 'fonte: Meta Ads', cor: LARANJA, campos: [
    T('s7_campanha', 'Objetivo, campanha e conjunto em uso (nome exato)'),
    T('s7_horario', 'Regra de horário dos anúncios e dias abertos'),
    T('s7_verba', 'Verba semanal planejada e teto autorizado'),
    L('s7_funcionou', 'Ofertas e criativos que funcionaram (e por quê)', 'Como responder: nome do anúncio ou da oferta, período e o resultado em número, mais o motivo provável (prova social, produto em destaque, preço claro, gancho nos 3 primeiros segundos).'),
    L('s7_nao_funcionou', 'Ofertas e criativos que NÃO funcionaram', 'Como responder: mesmo formato; evite concluir sem número.'),
    C('s7_testes', 'Testes em andamento ou planejados', ['Criativo novo contra o campeão', 'Oferta de dia fraco', 'Raio maior', 'Vídeo de depoimento', 'Promoção de primeira compra']),
    T('s7_cpp', 'Custo por pedido saudável e teto'),
    T('s7_retorno', 'Retorno mínimo e de sucesso'),
    T('s7_conversa', 'Custo por conversa, meta e teto (se Mensagens)'),
    T('s7_freq_alerta', 'Frequência de alerta'),
    T('s7_conv_cardapio', 'Conversão do cardápio de alerta'),
    C('s7_fora_meta', 'Fora da meta, o agente faz o quê', ['Só avisa o Jeferson', 'Propõe troca de criativo', 'Pausa o anúncio ruim e avisa', 'Reduz a verba do anúncio ruim', 'Nunca decide sozinho']),
  ] },
  { id: '7b', titulo: 'Pagamento da verba', cor: LARANJA, campos: [
    T('s7b_forma', 'Forma (Pix QR de recarga, cartão), dia, valor semanal e quem envia'),
    T('s7b_saldo', 'Saldo mínimo para avisar'),
  ] },
  { id: '8', titulo: 'Cardápio digital e recompra', hub: 'se aplicável', cor: ROXO, campos: [
    C('s8_estrutura', 'Estrutura (categorias, combos, adicionais) e problemas conhecidos', ['Topo com item barato em vez de combo', 'Itens sem foto', 'Nome com numeração', 'Descrição vaga', 'Frete e pedido mínimo altos', 'Poucos adicionais e sem bebida sugerida'], 'Descreva categorias, combos e adicionais em "Outro / detalhe" e marque os problemas conhecidos.'),
    T('s8_cupons', 'Cupons ativos e regras'),
    C('s8_recompra', 'Recompra em uso e tamanho da base', ['Cupom pós-pedido', 'Mensagem no WhatsApp', 'Cartão fidelidade', 'Lista de clientes', 'Nada hoje'], 'Escreva o tamanho da base em "Outro / detalhe".'),
    C('s8_desconto', 'Desconto máximo sem consultar o dono', ['Nenhum, tudo passa pelo dono', 'Só brinde ou upgrade, sem desconto em %', 'Até um percentual que o dono definir'], 'Se houver percentual, escreva qual em "Outro / detalhe".'),
    T('s8_ifood', 'Taxa iFood de referência e % em marketplace'),
  ] },
  { id: '9', titulo: 'Google Meu Negócio e avaliações', cor: ROXO, campos: [
    T('s9_nota', 'Nota, número de avaliações e data da checagem'),
    C('s9_tom', 'Tom das respostas e assinatura', ['Caloroso e curto, 2 a 3 linhas, com o nome da pessoa e o prato citado', 'Formal e cordial, sem emoji', 'Descontraído, com 1 emoji', 'Assinatura: Equipe do restaurante', 'Assinatura: nome do dono', 'Assinatura: nome de quem atende'], 'Regra de ouro: nunca copiar e colar a mesma resposta.'),
    C('s9_negativa', 'Como responder avaliação negativa', ['Agradecer o aviso e reconhecer sem discutir', 'Pedir desculpas pelo ocorrido sem admitir culpa de forma ampla', 'Não expor dado do pedido', 'Levar a conversa para o WhatsApp oficial', 'Convidar para voltar'], 'Nunca culpar o cliente. Defina em "Outro / detalhe" se pode oferecer compensação e quem autoriza.'),
    C('s9_termos', 'Termos a evitar e a incluir', ['Evitar: "infelizmente"', 'Evitar: "mas" logo depois de elogiar', 'Evitar: culpar o cliente', 'Evitar: prometer reembolso em público', 'Evitar: desconto em resposta pública', 'Incluir: nome da pessoa', 'Incluir: nome do prato elogiado', 'Incluir: "volte sempre"', 'Incluir: "sua opinião nos ajuda"']),
    C('s9_aprova', 'Quem aprova e quem publica', ['O dono aprova toda resposta e a Kurtz publica', 'A Kurtz publica as positivas sozinha e o dono aprova só as negativas', 'A Kurtz decide tudo (só depois de o agente de GMN ser validado)']),
  ] },
  { id: '10', titulo: 'Conteúdo e redes', cor: ROXO, campos: [
    C('s10_frequencia', 'Frequência combinada e temas (o que funciona e o que o cliente não quer)', ['1 vídeo curto por dia feito pelo restaurante', '3 stories por semana', '2 a 3 reels por semana', 'Só os 3 destaques fixos', 'Tema: bastidores da cozinha', 'Tema: prato em close', 'Tema: avaliações de clientes', 'Tema: promoção do dia', 'Tema: história do dono'], 'A Kurtz não faz grade diária de posts, a menos que esteja no contrato. Escreva o que o cliente não quer em "Outro / detalhe".'),
    C('s10_datas', 'Datas fixas do ano', ['Aniversário do restaurante', 'Dia dos Namorados', 'Dia das Mães', 'Dia dos Pais', 'Dia das Crianças', 'Black Friday', 'Natal e Ano Novo', 'Datas locais']),
    C('s10_material', 'Quem fornece material e prazo', ['O dono manda fotos e vídeos pelo WhatsApp até 48 horas antes', 'A captação da Kurtz cobre o mês', 'O restaurante grava e a Kurtz edita']),
  ] },
  { id: '11', titulo: 'Relatórios e reuniões', cor: AMARELO, campos: [
    T('s11_formato', 'Formato (semanal ou mensal), dia e canal', { dica: 'Opção padrão Kurtz: relatório semanal toda segunda no grupo oficial, e análise mensal na reunião de alinhamento.' }),
    T('s11_metricas', 'Métricas obrigatórias', { dica: 'Delivery = faturamento via cardápio, pedidos, investido, faturamento gerado pelo anúncio. Mensagens = conversas, custo por conversa, investido, alcance.' }),
    C('s11_valoriza', 'O que o cliente valoriza e o que ignora', ['Valoriza número de pedidos e faturamento', 'Valoriza o PDF e a explicação', 'Só olha o resumo do WhatsApp', 'Ignora gráfico e termos técnicos', 'Responde mais quando há uma ação concreta a aprovar']),
    T('s11_reuniao', 'Reunião de alinhamento (frequência, pauta, participantes)', { dica: 'Opção de pauta: 1) resultado do mês contra o anterior; 2) o que funcionou e o que não; 3) pendências do restaurante; 4) datas e ofertas do mês seguinte; 5) decisões e aprovações.' }),
    T('s11_ultima', 'Última e próxima reunião'),
  ] },
  { id: '12', titulo: 'Histórico de resultados', hub: 'HUB: campanhas_semanais, desempenho_mensal', cor: AMARELO, campos: [
    T('s12_base', 'Linha de base antes da Kurtz'),
    T('s12_melhor_pior', 'Melhor e pior mês (e a causa)'),
    T('s12_3meses', 'Últimos 3 meses'),
    T('s12_estrategias', 'Estratégias executadas e resultado'),
    L('s12_aprendizados', 'Aprendizados permanentes', 'Como responder: frases curtas do tipo "quando X, acontece Y". Exemplos de molde: "oferta de dia fraco vende mais que desconto no pico"; "criativo com depoimento converte melhor"; "quando o saldo zera, o anúncio para e os pedidos caem".'),
  ] },
  { id: '13', titulo: 'Pendências, riscos e relacionamento', hub: 'HUB: pendencias, notas', cor: AMARELO, campos: [
    T('s13_pendencias', 'Pendências abertas (o que, com quem, prazo)'),
    C('s13_churn', 'Risco de churn e sinais', ['O dono julga por sensação e não por número', 'Atraso em pagamento', 'Pede desconto ou compara preço com outra agência', 'Demora para aprovar ou some do grupo', 'Reclama de resultado sem olhar o relatório', 'Mudança de dono ou de gerente']),
    C('s13_sensiveis', 'Pontos sensíveis e regras de comunicação (horários, áudio ou texto, assuntos só no privado)', ['Não mandar mensagem no horário de pico da cozinha', 'Prefere áudio', 'Prefere texto', 'Cobrança sempre no privado', 'Só aprova algo com o sócio presente'], 'Assuntos que irritam ou encantam o dono: escreva em "Outro / detalhe".'),
    C('s13_upsell', 'Oportunidades de upsell e renovação', ['Recompra e reativação de base', 'Nova captação de imagens', 'Reestruturação do perfil', 'Melhoria do cardápio', 'Gestão de conteúdo', 'Renovação com prazo maior'], 'Só entra aqui se o Jeferson decidir oferecer.'),
  ] },
  { id: '14', titulo: 'Objetivos e próximos 90 dias', cor: PRETO, campos: [
    C('s14_meta', 'Meta principal (número e prazo)', ['Aumentar pedidos ou conversas em um percentual que o dono aceite', 'Baixar o custo por pedido ou por conversa', 'Subir o valor médio do pedido', 'Renovar o contrato', 'Lotar os dias fracos'], 'Escreva o número e o prazo em "Outro / detalhe".'),
    L('s14_prioridades', 'Prioridades do próximo mês', 'Como responder: 1 a 3 itens com verbo, objeto e prazo (por exemplo, "criar 2 anúncios de oferta de dia fraco até dia 10").'),
    C('s14_gatilhos', 'Gatilhos que mudam a estratégia', ['Queda sustentada de pedidos por 2 semanas', 'Saldo zerado mais de uma vez no mês', 'Reclamação do dono', 'Mudança de preço ou de horário', 'Concorrente novo no raio', 'Fim de temporada']),
    T('s14_decisoes', 'Decisões vigentes deste cliente'),
  ] },
  { id: '15', titulo: 'Autonomia dos agentes neste cliente', cor: PRETO, campos: [
    A('s15_ler', 'Ler dados (Meta, cardápio, HUB)', 'LIVRE', 'LIVRE.'),
    A('s15_gravar', 'Gravar notas e relatórios no HUB', 'LIVRE', 'LIVRE, só acrescentando, nunca apagando.'),
    A('s15_anuncio', 'Criar e publicar anúncio dentro da meta', 'COM OK', 'COM OK até o agente ser validado; depois LIVRE dentro da meta.'),
    A('s15_verba', 'Alterar verba', 'COM OK', 'COM OK.'),
    A('s15_pausar', 'Pausar campanha fora da meta', 'COM OK', 'COM OK no começo; depois LIVRE, avisando o Jeferson.'),
    A('s15_oferta', 'Alterar cupom, preço ou oferta', 'COM OK', 'COM OK, e o cliente aprova no grupo.'),
    A('s15_avaliacao', 'Responder avaliação no Google', 'COM OK', 'positivas LIVRES após validação; negativas COM OK.'),
    A('s15_mensagem', 'Enviar mensagem ao cliente (QR de recarga, relatório)', 'COM OK', 'COM OK em cada envio.'),
  ] },
  { id: '16', titulo: 'Resumo para a IA (5 linhas)', cor: PRETO, campos: [
    L('s16_resumo', 'Seção 16 (resumo para a IA)', 'Molde: "[Nome] é [segmento] em [cidade], tom [tom]. Atendemos [serviços]. Não podemos [restrição]. O número a defender é [métrica e meta]. O maior risco agora é [risco]."'),
  ] },
];

export const AUTONOMIA = [['LIVRE', '#11643A', '#DDF3E6'], ['COM OK', '#8A5A00', '#FFF0CC'], ['PROIBIDO', '#B42318', '#FDE4E1']];
export const TODOS = SECOES.flatMap((s) => s.campos.map((f) => ({ ...f, secao: s.id })));
export const SENHA_OK = 'No HUB (Central Kurtz)';

// Mesma regra do banco (ficha_parece_senha): texto com cara de senha não entra na ficha
export function parecesenha(t) {
  if (!t) return false;
  const s = String(t);
  if (/(senha|password|pass|pwd)\s*[:=]\s*\S+/i.test(s)) return true;
  return s.length >= 6 && !/\s/.test(s) && !/^(https?:\/\/|www\.)/i.test(s) && /[A-Za-z]/.test(s) && (/[0-9]/.test(s) || /[^A-Za-z0-9]/.test(s));
}

const nv = (x) => (x == null ? '' : String(x).trim());
export const temConteudo = (val) => !!val && (!!nv(val.v) || !!(val.o && val.o.length) || !!nv(val.r));
export const estadoDe = (val) => (val && val.e) || 'definir';
export const completo = (val) => ['preenchido', 'na'].includes(estadoDe(val));

export function contar(resp, secao) {
  const campos = secao ? secao.campos : TODOS;
  const ok = campos.filter((f) => completo(resp?.[f.k])).length;
  return { ok, total: campos.length };
}
export const percentual = (resp) => { const { ok, total } = contar(resp); return total ? Math.round((ok / total) * 100) : 0; };

// Ao editar o conteúdo: A definir vira Preenchido sozinho; apagar tudo devolve a A definir
export function aplicarEdicao(val, patch) {
  const n = { ...(val || {}), ...patch };
  for (const k of ['v', 'n']) if (k in n && !nv(n[k])) delete n[k];
  if (n.o && !n.o.length) delete n.o;
  if (!nv(n.r)) delete n.r;
  const e = estadoDe(n);
  if (!('e' in patch)) {
    if (temConteudo(n) && e === 'definir') n.e = 'preenchido';
    else if (!temConteudo(n) && e === 'preenchido') n.e = 'definir';
  }
  if (!('h' in patch)) delete n.h; // editou: deixa de ser "do HUB"
  return n;
}

const limpar = (s) => String(s).replace(/\r?\n+/g, ' / ').replace(/\[/g, '(').replace(/\]/g, ')').replace(/---+/g, '—').replace(/\s+/g, ' ').trim();

export function respostaTexto(f, val) {
  const e = estadoDe(val);
  if (e === 'na') return 'Não se aplica';
  const partes = [];
  if (f.tipo === 'senha') { const v = nv(val?.v); partes.push(!v || parecesenha(v) ? SENHA_OK : v); }
  else {
    if (nv(val?.r)) partes.push(f.fmtR ? f.fmtR(nv(val.r)) : nv(val.r));
    for (const o of val?.o || []) partes.push(o);
    if (nv(val?.v)) partes.push(nv(val.v));
  }
  const txt = limpar(partes.join('; '));
  if (e === 'confirmar') { const n = limpar(nv(val?.n) || txt); return n ? 'A CONFIRMAR: ' + n : 'A CONFIRMAR'; }
  if (e === 'definir' || !txt) return f.tipo === 'senha' && e === 'preenchido' ? SENHA_OK : 'A DEFINIR';
  return txt;
}

export function fmtDataISO(iso) { if (!iso) return ''; const [a, m, d] = String(iso).slice(0, 10).split('-'); return d + '/' + m + '/' + a; }
export function fmtDataHora(ts) {
  const dt = ts ? new Date(ts) : new Date();
  return dt.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' });
}

// Arquivo lido pelos agentes: formato fixo, UTF-8 sem BOM
export function gerarMd({ nome, atualizadoEm, versao, resp }) {
  let md = '# FICHA TÉCNICA DE CONTEXTO · ' + String(nome || '').toUpperCase() + '\n\n';
  md += 'Assessoria Kurtz · Atualizada em: ' + fmtDataHora(atualizadoEm) + ' · Versão: ' + (versao || 1) + '\n\n';
  for (const s of SECOES) {
    md += '## ' + s.id + '. ' + s.titulo + '\n\n';
    for (const f of s.campos) md += '- **' + f.nome + ':** ' + respostaTexto(f, resp?.[f.k]) + '\n';
    md += '\n';
  }
  return md;
}
export const nomeArquivo = (nome) => 'FICHA_' + String(nome || 'CLIENTE').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') + '_v2.md';

const brl = (n) => 'R$ ' + Number(n).toLocaleString('pt-BR', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 });
// Sugestões vindas das tabelas do HUB (nunca gravadas sem o clique do usuário)
export function sugestoesHub({ c, ps = [], mrr, ctrs = [], pend = [], mensal = [], DIAS }) {
  const s = {}, put = (k, v) => { if (v != null && String(v).trim() !== '') s[k] = { v: String(v).trim() }; };
  const hh = (x) => (x || '').slice(0, 5);
  s.s0_status = { r: c.status };
  put('s0_cliente_id', c.id); put('s0_plataforma', c.plataforma_pedido); put('s0_meta_conta', c.conta_anuncios); put('s0_pagina_ig', c.instagram);
  put('s1_nome', c.nome); put('s1_responsaveis', [c.contato_nome, c.contato_whatsapp].filter(Boolean).join(' · '));
  put('s1_local', [c.cidade, c.segmento].filter(Boolean).join(' · ')); put('s1_instagram', c.instagram || c.link_instagram); put('s1_gmn', c.link_google); put('s1_cardapio', c.link_cardapio);
  put('s1_horario', [c.horario_funcionamento, c.dia_fechamento != null && 'Fecha ' + DIAS[c.dia_fechamento]].filter(Boolean).join(' · '));
  put('s1_canais', (c.canais_pedido || []).join(', '));
  const resp = ps.find((p) => p.id === c.responsavel)?.nome;
  put('s1_kurtz', [resp, c.dia_bloco != null && 'bloco ' + DIAS[c.dia_bloco] + ' ' + hh(c.horario_bloco_terca), c.alinhamento_nth && c.alinhamento_dow != null && 'alinhamento ' + c.alinhamento_nth + 'ª ' + DIAS[c.alinhamento_dow] + ' ' + hh(c.alinhamento_hora)].filter(Boolean).join(' · '));
  const ct = ctrs.find((x) => x.status === 'Ativa') || ctrs[0];
  if (ct) {
    put('s2_prazo', ['Início ' + fmtDataISO(ct.inicio), ct.meses && 'prazo ' + ct.meses + ' meses', ct.fim && 'fim ' + fmtDataISO(ct.fim), mrr?.proximo_fim && 'renovação prevista ' + fmtDataISO(mrr.proximo_fim)].filter(Boolean).join(' · '));
    put('s2_valor', [brl(ct.valor) + (ct.periodicidade ? ' (' + String(ct.periodicidade).toLowerCase() + ')' : ''), ct.dia_cobranca && 'cobrança dia ' + ct.dia_cobranca].filter(Boolean).join(' · '));
    put('s2_servicos', [...new Set(ctrs.filter((x) => x.status === 'Ativa').map((x) => x.produtos?.nome || x.descricao).filter(Boolean))].join(', ') || (c.servicos || []).join(', '));
  } else put('s2_servicos', (c.servicos || []).join(', '));
  if (mrr?.mrr != null && !s.s2_valor) put('s2_valor', brl(mrr.mrr) + '/mês');
  put('s3_faz', (c.servicos || []).join(', ')); put('s3_nao_faz', c.escopo_fora); put('s3_nunca', c.restricoes);
  put('s11_ultima', [c.ultima_reuniao && 'Última: ' + fmtDataISO(c.ultima_reuniao), c.proxima_reuniao && 'Próxima: ' + fmtDataISO(c.proxima_reuniao)].filter(Boolean).join(' · '));
  put('s12_3meses', mensal.map((m) => String(m.mes).slice(5, 7) + '/' + String(m.mes).slice(0, 4) + ': ' + [m.fat_cardapio != null && 'fat. cardápio ' + brl(m.fat_cardapio), m.pedidos != null && m.pedidos + ' pedidos', m.investido != null && 'investido ' + brl(m.investido)].filter(Boolean).join(', ')).join('; '));
  put('s13_pendencias', pend.map((p) => p.descricao + (p.prazo ? ' (prazo ' + fmtDataISO(p.prazo) + ')' : '')).join('; '));
  return s;
}
